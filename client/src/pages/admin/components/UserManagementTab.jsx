import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  Users, 
  UserPlus, 
  Search, 
  Edit3, 
  ShieldCheck, 
  ShieldAlert, 
  CheckCircle2, 
  AlertCircle,
  FileBadge,
  Phone,
  Mail,
  RefreshCw,
  Power
} from 'lucide-react';
import { api } from '../../../services/api';
import { useAuth } from '../../../context/useAuth';
import { formatDateID } from '../../../utils/dateUtils';
import UserModal from './UserModal';

export default function UserManagementTab() {
  const { currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);

  // Toggle Confirm State
  const [confirmToggle, setConfirmToggle] = useState(null);
  const [toggleLoading, setToggleLoading] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getUsers();
      if (res && res.data) {
        setUsers(res.data);
      }
    } catch (err) {
      setError(err.message || 'Gagal memuat daftar staf klinik.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // Computed summary metrics
  const stats = useMemo(() => {
    const total = users.length;
    const dokter = users.filter(u => u.role === 'dokter').length;
    const apoteker = users.filter(u => u.role === 'apoteker').length;
    const admin = users.filter(u => u.role === 'admin').length;
    const active = users.filter(u => u.is_active !== 0).length;
    return { total, dokter, apoteker, admin, active };
  }, [users]);

  // Filtered users
  const filteredUsers = useMemo(() => {
    return users.filter(user => {
      // Role filter
      if (roleFilter !== 'ALL' && user.role !== roleFilter) return false;

      // Status filter
      if (statusFilter === 'active' && user.is_active === 0) return false;
      if (statusFilter === 'inactive' && user.is_active !== 0) return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = user.name?.toLowerCase().includes(q);
        const matchEmail = user.email?.toLowerCase().includes(q);
        const matchSip = user.sip_number?.toLowerCase().includes(q);
        const matchPhone = user.phone?.toLowerCase().includes(q);
        if (!matchName && !matchEmail && !matchSip && !matchPhone) return false;
      }

      return true;
    });
  }, [users, roleFilter, statusFilter, searchQuery]);

  const handleOpenAdd = () => {
    setSelectedUser(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (user) => {
    setSelectedUser(user);
    setModalOpen(true);
  };

  const handleExecuteToggle = async () => {
    if (!confirmToggle) return;
    setToggleLoading(true);
    try {
      const nextActive = confirmToggle.is_active === 0 ? 1 : 0;
      await api.toggleUserStatus(confirmToggle.id, nextActive);
      setFeedback({
        type: 'success',
        message: `Status akun '${confirmToggle.name}' berhasil diperbarui.`
      });
      setConfirmToggle(null);
      fetchUsers();
      setTimeout(() => setFeedback(null), 4000);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Gagal mengubah status akun.'
      });
    } finally {
      setToggleLoading(false);
    }
  };

  const getRoleBadge = (role) => {
    switch (role) {
      case 'dokter':
        return {
          bg: 'bg-emerald-50 text-emerald-800 border-emerald-200',
          label: 'Dokter',
          desc: 'Pelayanan Medis'
        };
      case 'apoteker':
        return {
          bg: 'bg-teal-50 text-teal-800 border-teal-200',
          label: 'Apoteker',
          desc: 'Instalasi Farmasi'
        };
      case 'admin':
        return {
          bg: 'bg-blue-50 text-[#155ea3] border-blue-200',
          label: 'Admin',
          desc: 'Logistik & Sistem'
        };
      default:
        return {
          bg: 'bg-slate-50 text-slate-800 border-slate-200',
          label: role,
          desc: 'Staff'
        };
    }
  };

  const getInitials = (name) => {
    if (!name) return 'U';
    const parts = name.replace(/^(dr\.|apt\.|sp\.[a-z]+)/gi, '').trim().split(' ');
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return parts[0].slice(0, 2).toUpperCase();
  };

  return (
    <div className="space-y-5">
      {/* Top Notification Feedback */}
      {feedback && (
        <div className={`flex items-center justify-between p-3.5 rounded-xl border text-xs font-semibold animate-in fade-in duration-150 ${
          feedback.type === 'success' 
            ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
            : 'bg-rose-50 text-rose-800 border-rose-200'
        }`}>
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
            &times;
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between p-3.5 rounded-xl border bg-rose-50 text-rose-800 border-rose-200 text-xs font-semibold">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError(null)} className="text-rose-400 hover:text-rose-600 cursor-pointer">
            &times;
          </button>
        </div>
      )}

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Staf Klinik</div>
            <div className="text-2xl font-bold text-slate-900 mt-0.5">{stats.total}</div>
            <div className="text-[11px] text-emerald-600 font-medium mt-0.5">{stats.active} aktif bertugas</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#155ea3] flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Dokter Spesialis/Umum</div>
            <div className="text-2xl font-bold text-emerald-700 mt-0.5">{stats.dokter}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">SIP Rekam Medis</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <FileBadge className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Apoteker & Farmasi</div>
            <div className="text-2xl font-bold text-teal-700 mt-0.5">{stats.apoteker}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Dispensing & Etiket</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Administrator Logistik</div>
            <div className="text-2xl font-bold text-[#155ea3] mt-0.5">{stats.admin}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Kelola Stok & Akun</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#155ea3] flex items-center justify-center">
            <ShieldAlert className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Controls Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Left: Search */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama staf, email, nomor SIP/STRA, atau telepon..."
              className="w-full pl-9 pr-4 py-2 bg-slate-50 hover:bg-slate-100/70 focus:bg-white border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#155ea3] focus:border-transparent transition"
            />
          </div>

          {/* Right: Role & Status Filters + Add Button */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Role Filter Pills */}
            <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200/60 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setRoleFilter('ALL')}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  roleFilter === 'ALL' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Semua
              </button>
              <button
                type="button"
                onClick={() => setRoleFilter('dokter')}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  roleFilter === 'dokter' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Dokter
              </button>
              <button
                type="button"
                onClick={() => setRoleFilter('apoteker')}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  roleFilter === 'apoteker' ? 'bg-white text-teal-800 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Apoteker
              </button>
              <button
                type="button"
                onClick={() => setRoleFilter('admin')}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  roleFilter === 'admin' ? 'bg-white text-[#155ea3] shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Admin
              </button>
            </div>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter Status Akun"
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-[#155ea3] cursor-pointer"
            >
              <option value="ALL">Semua Status</option>
              <option value="active">Aktif</option>
              <option value="inactive">Dinonaktifkan</option>
            </select>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={fetchUsers}
              disabled={loading}
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition cursor-pointer"
              title="Segarkan Data Staf"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            {/* Add New Staff Button */}
            <button
              type="button"
              onClick={handleOpenAdd}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-[#155ea3] hover:bg-[#0e4377] transition cursor-pointer flex items-center gap-1.5 shadow-xs"
            >
              <UserPlus className="w-4 h-4" />
              <span>Tambah Staf Baru</span>
            </button>
          </div>
        </div>

        {/* Mobile Card View */}
        <div className="divide-y divide-slate-100 sm:hidden">
          {loading && users.length === 0 ? (
            <div className="py-10 text-center text-slate-400 text-xs">
              <div className="w-6 h-6 border-2 border-[#155ea3] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              <span>Memuat data pengguna klinik...</span>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="py-10 text-center text-slate-400 text-xs px-4">
              <Users className="w-7 h-7 text-slate-300 mx-auto mb-2" />
              <p className="font-semibold text-slate-600">Tidak ada data staf yang cocok</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Coba ubah kata kunci pencarian atau filter role/status.</p>
            </div>
          ) : (
            filteredUsers.map((u) => {
              const roleBadge = getRoleBadge(u.role);
              const isCurrent = currentUser?.id === u.id;
              const isActive = u.is_active !== 0;

              return (
                <div key={u.id} className="p-4 space-y-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                        u.role === 'dokter'
                          ? 'bg-emerald-100 text-emerald-800'
                          : u.role === 'apoteker'
                          ? 'bg-teal-100 text-teal-800'
                          : 'bg-blue-100 text-[#155ea3]'
                      }`}>
                        {getInitials(u.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                          <span className="truncate">{u.name}</span>
                          {isCurrent && (
                            <span className="text-[10px] font-bold text-blue-600 bg-blue-50 border border-blue-200 px-1.5 py-0.2 rounded-md">
                              Anda
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono truncate">{u.email}</div>
                      </div>
                    </div>

                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-wider shrink-0 ${roleBadge.bg}`}>
                      {roleBadge.label}
                    </span>
                  </div>

                  <div className="bg-slate-50 border border-slate-100 rounded-xl p-2.5 space-y-1 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Izin Praktik:</span>
                      <span className="font-mono font-semibold text-slate-700 truncate">
                        {u.sip_number || 'Belum disetel'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Telepon:</span>
                      <span className="text-slate-700">{u.phone || '-'}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Status Akun:</span>
                      <span className={`inline-flex items-center gap-1.5 font-semibold ${isActive ? 'text-emerald-700' : 'text-slate-500'}`}>
                        <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                        {isActive ? 'Aktif' : 'Dinonaktifkan'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(u)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 active:scale-95 transition-transform cursor-pointer"
                    >
                      Edit Staf
                    </button>
                    <button
                      type="button"
                      disabled={isCurrent}
                      onClick={() => setConfirmToggle(u)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border active:scale-95 transition-transform ${
                        isCurrent
                          ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                          : isActive
                          ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100 cursor-pointer'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 cursor-pointer'
                      }`}
                    >
                      {isActive ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table Content */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/75 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4 sm:px-6">Staf & Identitas</th>
                <th className="py-3 px-4">Role & Hak Akses</th>
                <th className="py-3 px-4">Izin Praktik / Kontak</th>
                <th className="py-3 px-4">Status Akun</th>
                <th className="py-3 px-4">Terdaftar</th>
                <th className="py-3 px-4 sm:px-6 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading && users.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-slate-400">
                    <div className="w-7 h-7 border-2 border-[#155ea3] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    <span>Memuat data pengguna klinik...</span>
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-slate-400">
                    <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="font-semibold text-slate-600">Tidak ada data staf yang cocok</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Coba ubah kata kunci pencarian atau filter role.</p>
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const roleBadge = getRoleBadge(u.role);
                  const isCurrent = currentUser?.id === u.id;
                  const isActive = u.is_active !== 0;

                  return (
                    <tr key={u.id} className="hover:bg-slate-50/60 transition">
                      {/* Name & Email */}
                      <td className="py-3.5 px-4 sm:px-6">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                            u.role === 'dokter' 
                              ? 'bg-emerald-100 text-emerald-800' 
                              : u.role === 'apoteker' 
                              ? 'bg-teal-100 text-teal-800' 
                              : 'bg-blue-100 text-[#155ea3]'
                          }`}>
                            {getInitials(u.name)}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 flex items-center gap-1.5">
                              <span>{u.name}</span>
                              {isCurrent && (
                                <span className="text-[10px] font-bold text-blue-600 bg-blue-50 border border-blue-200 px-1.5 py-0.2 rounded-md">
                                  Anda
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                              <Mail className="w-3 h-3 text-slate-400" />
                              <span className="font-mono">{u.email}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Role & Responsibility */}
                      <td className="py-3.5 px-4">
                        <div className="inline-flex flex-col">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-wider ${roleBadge.bg}`}>
                            {roleBadge.label}
                          </span>
                          <span className="text-[10px] text-slate-400 mt-0.5 font-medium">
                            {roleBadge.desc}
                          </span>
                        </div>
                      </td>

                      {/* License (SIP/STRA) & Phone */}
                      <td className="py-3.5 px-4">
                        <div>
                          {u.sip_number ? (
                            <div className="font-mono text-[11px] text-slate-700 font-semibold flex items-center gap-1">
                              <FileBadge className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                              <span>{u.sip_number}</span>
                            </div>
                          ) : (
                            <span className="text-slate-400 text-[11px] italic">Belum disetel</span>
                          )}
                          {u.phone ? (
                            <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                              <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                              <span>{u.phone}</span>
                            </div>
                          ) : (
                            <span className="text-[10px] text-slate-400">-</span>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-emerald-500 ring-2 ring-emerald-200' : 'bg-slate-400'}`} />
                          <span className={`font-semibold text-xs ${isActive ? 'text-emerald-700' : 'text-slate-500'}`}>
                            {isActive ? 'Aktif' : 'Dinonaktifkan'}
                          </span>
                        </div>
                      </td>

                      {/* Registered Date */}
                      <td className="py-3.5 px-4 text-slate-500 text-[11px]">
                        {u.created_at ? formatDateID(u.created_at) : '-'}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 sm:px-6 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(u)}
                            className="p-1.5 text-slate-500 hover:text-[#155ea3] hover:bg-blue-50 rounded-lg transition cursor-pointer"
                            title="Edit data staf"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            disabled={isCurrent}
                            onClick={() => setConfirmToggle(u)}
                            className={`p-1.5 rounded-lg transition cursor-pointer ${
                              isCurrent 
                                ? 'text-slate-300 cursor-not-allowed' 
                                : isActive 
                                ? 'text-slate-500 hover:text-rose-600 hover:bg-rose-50' 
                                : 'text-slate-500 hover:text-emerald-600 hover:bg-emerald-50'
                            }`}
                            title={
                              isCurrent 
                                ? 'Anda tidak dapat menonaktifkan akun sendiri' 
                                : isActive 
                                ? 'Cabut akses / Nonaktifkan staf' 
                                : 'Aktifkan kembali akses staf'
                            }
                          >
                            <Power className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirmation Dialog for Active Status Toggle */}
      {confirmToggle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 animate-in zoom-in-95 duration-150">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-3">
              <Power className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">
              {confirmToggle.is_active !== 0 ? 'Nonaktifkan Akun Staf?' : 'Aktifkan Kembali Akun Staf?'}
            </h3>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              {confirmToggle.is_active !== 0 
                ? `Akun ${confirmToggle.name} (${confirmToggle.role}) tidak akan bisa login ke sistem klinik lagi. Data rekam medis historis tetap tersimpan utuh.`
                : `Akun ${confirmToggle.name} (${confirmToggle.role}) akan diizinkan kembali untuk login dan bertugas.`}
            </p>

            <div className="flex items-center justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setConfirmToggle(null)}
                disabled={toggleLoading}
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleExecuteToggle}
                disabled={toggleLoading}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white transition cursor-pointer ${
                  confirmToggle.is_active !== 0 
                    ? 'bg-rose-600 hover:bg-rose-700' 
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {toggleLoading ? 'Memproses...' : confirmToggle.is_active !== 0 ? 'Ya, Nonaktifkan' : 'Ya, Aktifkan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit User Modal */}
      <UserModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        userToEdit={selectedUser}
        onSaved={fetchUsers}
      />
    </div>
  );
}
