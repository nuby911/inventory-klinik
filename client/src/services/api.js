const API_BASE = '/api';

function getAuthHeaders() {
  try {
    const saved = sessionStorage.getItem('almedika_user');
    if (saved) {
      const user = JSON.parse(saved);
      return {
        'Authorization': `Bearer ${user.token || ''}`
      };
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
        sessionStorage.removeItem('almedika_user');
        localStorage.removeItem('almedika_user');
      } catch {
        // silent
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('almedika:unauthorized'));
      }
    }

    throw new Error(errorMsg);
  }

  if (!contentType.includes('application/json')) {
    const text = await response.text().catch(() => '');
    throw new Error(`Format respons server bukan JSON: ${text.slice(0, 60)}...`);
  }

  const data = await response.json();
  return data;
}

export const api = {
  // Prescriptions
  getPrescriptions: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/prescriptions${query ? `?${query}` : ''}`);
  },
  getPrescriptionById: (id) => request(`/prescriptions/${id}`),
  createPrescription: (payload) => request('/prescriptions', { method: 'POST', body: JSON.stringify(payload) }),
  updatePrescriptionStatus: (id, status, cancellation_reason = null) => {
    const body = typeof status === 'object' ? status : { status, cancellation_reason };
    return request(`/prescriptions/${id}/status`, { method: 'PATCH', body: JSON.stringify(body) });
  },
  dispensePrescription: (id) => request(`/prescriptions/${id}/dispense`, { method: 'POST' }),
  getEtiketData: (id) => request(`/prescriptions/${id}/etiket`),

  // Medicines
  getMedicines: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/medicines${query ? `?${query}` : ''}`);
  },
  getMedicineById: (id) => request(`/medicines/${id}`),
  getMedicineKpis: () => request('/medicines/kpis'),
  createMedicine: (payload) => request('/medicines', { method: 'POST', body: JSON.stringify(payload) }),
  updateMedicine: (id, payload) => request(`/medicines/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  // Batches
  getBatches: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/batches${query ? `?${query}` : ''}`);
  },
  getExpiringBatches: (days = 60) => request(`/batches/expiring?days=${days}`),
  addBatch: (payload) => request('/batches', { method: 'POST', body: JSON.stringify(payload) }),

  // Reports
  getRecapReport: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/reports/recap${query ? `?${query}` : ''}`);
  },
  getLogisticsReport: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/reports/logistics${query ? `?${query}` : ''}`);
  },

  // Patients & Auth
  getPatients: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/patients${query ? `?${query}` : ''}`);
  },
  getPatientById: (id) => request(`/patients/${id}`),
  createPatient: (payload) => request('/patients', { method: 'POST', body: JSON.stringify(payload) }),
  // Users & Staff Management
  getUsers: () => request('/users'),
  createUser: (payload) => request('/users', { method: 'POST', body: JSON.stringify(payload) }),
  updateUser: (id, payload) => request(`/users/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  toggleUserStatus: (id, is_active) => request(`/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ is_active }) }),
  changePassword: (payload) => request('/users/change-password', { method: 'POST', body: JSON.stringify(payload) }),
  
  // Auth
  login: async (credentials) => {
    return await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials)
    });
  }
};
