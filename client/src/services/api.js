const API_BASE = import.meta.env.VITE_API_URL || '/api';
export const AUTH_STORAGE_KEY = 'almedika_user';
export const AUTH_UNAUTHORIZED_EVENT = 'almedika:unauthorized';

function withQuery(path, params = {}) {
  const query = new URLSearchParams(params).toString();
  return `${path}${query ? `?${query}` : ''}`;
}

function getAuthHeaders() {
  try {
    const saved = sessionStorage.getItem(AUTH_STORAGE_KEY);
    if (saved) {
      const user = JSON.parse(saved);
      return { Authorization: `Bearer ${user.token || ''}` };
    }
  } catch {
    // silent
  }
  return {};
}

async function request(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const authHeaders = getAuthHeaders();
  const headers = {
    'Content-Type': 'application/json',
    ...authHeaders,
    ...options.headers,
  };

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';

  if (!response.ok) {
    let errorMsg = `Server error (${response.status})`;
    if (contentType.includes('application/json')) {
      const errData = await response.json().catch(() => ({}));
      errorMsg = errData.message || errorMsg;
    } else {
      const text = await response.text().catch(() => '');
      if (response.status === 404) {
        errorMsg = 'Endpoint API tidak ditemukan (404). Pastikan server backend telah dimuat ulang.';
      } else if (text) {
        errorMsg = `Server error (${response.status}): ${text.slice(0, 80)}`;
      }
    }

    if (
      !endpoint.startsWith('/auth/login') &&
      (response.status === 401 ||
        (response.status === 403 && errorMsg.toLowerCase().includes('dinonaktifkan')))
    ) {
      try {
        sessionStorage.removeItem(AUTH_STORAGE_KEY);
        localStorage.removeItem(AUTH_STORAGE_KEY);
      } catch {
        // silent
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(AUTH_UNAUTHORIZED_EVENT));
      }
    }

    throw new Error(errorMsg);
  }

  if (!contentType.includes('application/json')) {
    const text = await response.text().catch(() => '');
    throw new Error(`Format respons server bukan JSON: ${text.slice(0, 60)}...`);
  }

  return response.json();
}

export const api = {
  // Prescriptions
  getPrescriptions: (params = {}) => request(withQuery('/prescriptions', params)),
  getPrescriptionById: (id) => request(`/prescriptions/${id}`),
  createPrescription: (payload) => request('/prescriptions', { method: 'POST', body: JSON.stringify(payload) }),
  updatePrescriptionStatus: (id, status, cancellation_reason = null) => {
    const body = typeof status === 'object' ? status : { status, cancellation_reason };
    return request(`/prescriptions/${id}/status`, { method: 'PATCH', body: JSON.stringify(body) });
  },
  dispensePrescription: (id) => request(`/prescriptions/${id}/dispense`, { method: 'POST' }),
  getEtiketData: (id) => request(`/prescriptions/${id}/etiket`),

  // Medicines
  getMedicines: (params = {}) => request(withQuery('/medicines', params)),
  getMedicineKpis: () => request('/medicines/kpis'),
  createMedicine: (payload) => request('/medicines', { method: 'POST', body: JSON.stringify(payload) }),
  updateMedicine: (id, payload) => request(`/medicines/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  // Batches
  getBatches: (params = {}) => request(withQuery('/batches', params)),
  getExpiringBatches: (days = 60) => request(`/batches/expiring?days=${days}`),
  addBatch: (payload) => request('/batches', { method: 'POST', body: JSON.stringify(payload) }),

  // Reports
  getRecapReport: (params = {}) => request(withQuery('/reports/recap', params)),
  getLogisticsReport: (params = {}) => request(withQuery('/reports/logistics', params)),

  // Patients
  getPatients: (params = {}) => request(withQuery('/patients', params)),
  createPatient: (payload) => request('/patients', { method: 'POST', body: JSON.stringify(payload) }),

  // Users & Staff Management
  getUsers: () => request('/users'),
  createUser: (payload) => request('/users', { method: 'POST', body: JSON.stringify(payload) }),
  updateUser: (id, payload) => request(`/users/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  toggleUserStatus: (id, is_active) => request(`/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ is_active }) }),
  changePassword: (payload) => request('/users/change-password', { method: 'POST', body: JSON.stringify(payload) }),

  // Auth
  login: (credentials) => request('/auth/login', { method: 'POST', body: JSON.stringify(credentials) })
};
