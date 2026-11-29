import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Users,
  UserPlus,
  Search,
  Edit3,
  ShieldCheck,
  ShieldAlert,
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
import Modal from '../../../components/ui/Modal';
import FeedbackBanner from '../../../components/ui/FeedbackBanner';

export default function UserManagementTab() {
  const { currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);

  const [confirmToggle, setConfirmToggle] = useState(null);
  const [toggleLoading, setToggleLoading] = useState(false);

  const loadUsersData = useCallback(async () => {
    const res = await api.getUsers();
    return Array.isArray(res?.data) ? res.data : [];
  }, []);

  useEffect(() => {
    let active = true;
    loadUsersData()
      .then((rows) => {
        if (!active) return;
        setUsers(rows);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Gagal memuat daftar staf klinik.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [loadUsersData]);

  const handleRefreshUsers = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      const rows = await loadUsersData();
      setUsers(rows);
    } catch (err) {
      setError(err.message || 'Gagal memuat daftar staf klinik.');
    } finally {
      setRefreshing(false);
    }
  }, [loadUsersData]);

  const stats = useMemo(() => {
    const total = users.length;
    const dokter = users.filter((u) => u.role === 'dokter').length;
    const apoteker = users.filter((u) => u.role === 'apoteker').length;
    const admin = users.filter((u) => u.role === 'admin').length;
    const active = users.filter((u) => u.is_active !== 0).length;
    return { total, dokter, apoteker, admin, active };
  }, [users]);

  const filteredUsers = useMemo(() => {
    return users.filter((user) => {
      if (roleFilter !== 'ALL' && user.role !== roleFilter) return false;
      if (statusFilter === 'active' && user.is_active === 0) return false;
      if (statusFilter === 'inactive' && user.is_active !== 0) return false;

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
      handleRefreshUsers();
      setTimeout(() => setFeedback(null), 5000);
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
          bg: 'bg-emerald-50 text-emerald-900 border-emerald-300',
          label: 'Dokter',
          desc: 'Pelayanan Medis'
        };
      case 'apoteker':
        return {
          bg: 'bg-teal-50 text-teal-900 border-teal-300',
          label: 'Apoteker',
          desc: 'Instalasi Farmasi'
        };
      case 'admin':
        return {
          bg: 'bg-[#e8f2fc] text-[#0f3d6b] border-[#b7d6f4]',
          label: 'Admin',
          desc: 'Logistik & Sistem'
        };
      default:
        return {
          bg: 'bg-slate-100 text-slate-800 border-slate-300',
          label: role,
          desc: 'Staf'
        };
    }
  };

  const getInitials = (name) => {
    if (!name) return 'U';
    const parts = name
      .replace(/^(dr\.|apt\.|sp\.[a-z]+)/gi, '')
      .trim()
      .split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return parts[0].slice(0, 2).toUpperCase();
  };

  return (
    <div className="space-y-5">
      <FeedbackBanner
        type={feedback?.type || 'success'}
        message={feedback?.message}
        onDismiss={() => setFeedback(null)}
      />
      <FeedbackBanner
        type="error"
        message={error}
        onDismiss={() => setError(null)}
      />

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-2xs flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-slate-600 uppercase tracking-wider">Total Staf</div>
            <div className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1 tabular-nums">
              {stats.total}
            </div>
            <div className="text-xs text-emerald-700 font-semibold mt-0.5 tabular-nums">
              {stats.active} aktif bertugas
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#e8f2fc] text-[#155ea3] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-2xs flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-slate-600 uppercase tracking-wider">Dokter</div>
            <div className="text-2xl sm:text-3xl font-bold text-emerald-700 mt-1 tabular-nums">
              {stats.dokter}
            </div>
            <div className="text-xs text-slate-600 mt-0.5">SIP Rekam Medis</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <FileBadge className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-2xs flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-slate-600 uppercase tracking-wider">Apoteker</div>
            <div className="text-2xl sm:text-3xl font-bold text-teal-700 mt-1 tabular-nums">
              {stats.apoteker}
            </div>
            <div className="text-xs text-slate-600 mt-0.5">Dispensing &amp; Etiket</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-2xs flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-slate-600 uppercase tracking-wider">Admin Logistik</div>
            <div className="text-2xl sm:text-3xl font-bold text-[#155ea3] mt-1 tabular-nums">
              {stats.admin}
            </div>
            <div className="text-xs text-slate-600 mt-0.5">Kelola Stok &amp; Akun</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#e8f2fc] text-[#155ea3] flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Cari staf berdasarkan nama, email, nomor SIP/STRA, atau telepon"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama staf, email, SIP/STRA, telepon..."
              className="w-full min-h-[40px] pl-9 pr-4 py-2 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-500 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25 transition"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex flex-wrap items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-semibold"
              role="group"
              aria-label="Filter role staf"
            >
              {[
                { id: 'ALL', label: 'Semua' },
                { id: 'dokter', label: 'Dokter' },
                { id: 'apoteker', label: 'Apoteker' },
                { id: 'admin', label: 'Admin' }
              ].map((r) => (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={roleFilter === r.id}
                  onClick={() => setRoleFilter(r.id)}
                  className={`min-h-[34px] px-3 py-1 rounded-lg transition cursor-pointer ${
                    roleFilter === r.id
                      ? 'bg-white text-[#0f3d6b] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter status akun staf"
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-800 focus:border-[#155ea3] focus:ring-2 focus:ring-[#155ea3]/25 cursor-pointer"
            >
              <option value="ALL">Semua Status</option>
              <option value="active">Aktif</option>
              <option value="inactive">Dinonaktifkan</option>
            </select>

            <button
              type="button"
              onClick={handleRefreshUsers}
              disabled={refreshing || loading}
              aria-label="Segarkan daftar staf klinik"
              title="Segarkan Data Staf"
              className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-4 h-4 ${refreshing || loading ? 'animate-spin text-[#155ea3]' : ''}`}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={handleOpenAdd}
              className="min-h-[40px] px-4 py-2 rounded-xl text-sm font-semibold text-white bg-[#155ea3] hover:bg-[#0f3d6b] transition cursor-pointer inline-flex items-center gap-1.5 shadow-xs whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah Staf Baru</span>
            </button>
          </div>
        </div>

        {/* Mobile Card View */}
        <div className="divide-y divide-slate-200 sm:hidden">
          {loading && users.length === 0 ? (
            <div className="py-10 text-center text-slate-600 text-sm">
              Memuat data pengguna klinik...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="py-10 text-center text-slate-600 text-sm px-4">
              <Users className="w-7 h-7 text-slate-400 mx-auto mb-2" aria-hidden="true" />
              <p className="font-semibold text-slate-800">Tidak ada data staf yang cocok</p>
              <p className="text-xs text-slate-600 mt-0.5">
                Coba ubah kata kunci pencarian atau filter role/status.
              </p>
            </div>
          ) : (
            filteredUsers.map((u) => {
              const roleBadge = getRoleBadge(u.role);
              const isCurrent = currentUser?.id === u.id;
              const isActive = u.is_active !== 0;

              return (
                <div key={u.id} className="p-4 space-y-3 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                          u.role === 'dokter'
                            ? 'bg-emerald-100 text-emerald-900'
                            : u.role === 'apoteker'
                            ? 'bg-teal-100 text-teal-900'
                            : 'bg-[#e8f2fc] text-[#0f3d6b]'
                        }`}
                      >
                        {getInitials(u.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 flex items-center gap-1.5 flex-wrap">
                          <span className="truncate">{u.name}</span>
                          {isCurrent && (
                            <span className="text-xs font-semibold text-[#0f3d6b] bg-[#e8f2fc] border border-[#b7d6f4] px-1.5 py-0.5 rounded-md">
                              Anda
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-600 font-mono truncate">{u.email}</div>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border shrink-0 ${roleBadge.bg}`}
                    >
                      {roleBadge.label}
                    </span>
                  </div>

                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600">Izin Praktik:</span>
                      <span className="font-mono font-semibold text-slate-800 truncate">
                        {u.sip_number || 'Belum disetel'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600">Telepon:</span>
                      <span className="text-slate-800">{u.phone || '—'}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600">Status Akun:</span>
                      <span
                        className={`inline-flex items-center gap-1.5 font-semibold ${
                          isActive ? 'text-emerald-800' : 'text-slate-600'
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isActive ? 'bg-emerald-600' : 'bg-slate-400'
                          }`}
                          aria-hidden="true"
                        />
                        {isActive ? 'Aktif' : 'Dinonaktifkan'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(u)}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 cursor-pointer transition"
                    >
                      Edit Staf
                    </button>
                    <button
                      type="button"
                      disabled={isCurrent}
                      onClick={() => setConfirmToggle(u)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                        isCurrent
                          ? 'bg-slate-100 text-slate-500 border-slate-200 cursor-not-allowed'
                          : isActive
                          ? 'bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100 cursor-pointer'
                          : 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100 cursor-pointer'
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

        {/* Desktop Table */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600 uppercase tracking-wider">
                <th className="py-3 px-5">Staf &amp; Identitas</th>
                <th className="py-3 px-4">Role &amp; Hak Akses</th>
                <th className="py-3 px-4">Izin Praktik &amp; Kontak</th>
                <th className="py-3 px-4 whitespace-nowrap">Status Akun</th>
                <th className="py-3 px-4 whitespace-nowrap">Terdaftar</th>
                <th className="py-3 px-5 text-right whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-600">
                    Memuat data pengguna klinik...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-600">
                    <Users className="w-8 h-8 text-slate-400 mx-auto mb-2" aria-hidden="true" />
                    <p className="font-semibold text-slate-800">Tidak ada data staf yang cocok</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Coba ubah kata kunci pencarian atau filter role.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const roleBadge = getRoleBadge(u.role);
                  const isCurrent = currentUser?.id === u.id;
                  const isActive = u.is_active !== 0;

                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                              u.role === 'dokter'
                                ? 'bg-emerald-100 text-emerald-900'
                                : u.role === 'apoteker'
                                ? 'bg-teal-100 text-teal-900'
                                : 'bg-[#e8f2fc] text-[#0f3d6b]'
                            }`}
                          >
                            {getInitials(u.name)}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                              <span>{u.name}</span>
                              {isCurrent && (
                                <span className="text-xs font-semibold text-[#0f3d6b] bg-[#e8f2fc] border border-[#b7d6f4] px-1.5 py-0.5 rounded-md">
                                  Anda
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-600 flex items-center gap-1.5 mt-0.5">
                              <Mail className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                              <span className="font-mono">{u.email}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="inline-flex flex-col items-start gap-0.5">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${roleBadge.bg}`}
                          >
                            {roleBadge.label}
                          </span>
                          <span className="text-xs text-slate-600">{roleBadge.desc}</span>
                        </div>
                      </td>

                      {/* Block-level rows: completely prevents "Belum disetel-" inline collision */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          {u.sip_number ? (
                            <div className="font-mono text-xs text-slate-800 font-semibold flex items-center gap-1.5">
                              <FileBadge
                                className="w-3.5 h-3.5 text-[#155ea3] shrink-0"
                                aria-hidden="true"
                              />
                              <span>{u.sip_number}</span>
                            </div>
                          ) : (
                            <div className="text-xs text-slate-600 italic">Belum disetel</div>
                          )}
                          <div className="text-xs text-slate-600 flex items-center gap-1.5">
                            <Phone className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                            <span>{u.phone || '—'}</span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              isActive ? 'bg-emerald-600' : 'bg-slate-400'
                            }`}
                            aria-hidden="true"
                          />
                          <span
                            className={`font-semibold text-xs ${
                              isActive ? 'text-emerald-800' : 'text-slate-600'
                            }`}
                          >
                            {isActive ? 'Aktif' : 'Dinonaktifkan'}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-slate-600 text-xs whitespace-nowrap tabular-nums">
                        {u.created_at ? formatDateID(u.created_at) : '—'}
                      </td>

                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(u)}
                            aria-label={`Edit data staf ${u.name}`}
                            title={`Edit data staf ${u.name}`}
                            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-slate-600 hover:text-[#155ea3] hover:bg-[#e8f2fc] rounded-lg transition cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            disabled={isCurrent}
                            onClick={() => setConfirmToggle(u)}
                            aria-label={
                              isCurrent
                                ? 'Tidak dapat menonaktifkan akun sendiri'
                                : isActive
                                ? `Nonaktifkan akun ${u.name}`
                                : `Aktifkan kembali akun ${u.name}`
                            }
                            title={
                              isCurrent
                                ? 'Anda tidak dapat menonaktifkan akun sendiri'
                                : isActive
                                ? 'Cabut akses / Nonaktifkan staf'
                                : 'Aktifkan kembali akses staf'
                            }
                            className={`min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg transition ${
                              isCurrent
                                ? 'text-slate-400 cursor-not-allowed'
                                : isActive
                                ? 'text-slate-600 hover:text-rose-700 hover:bg-rose-50 cursor-pointer'
                                : 'text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 cursor-pointer'
                            }`}
                          >
                            <Power className="w-4 h-4" aria-hidden="true" />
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

      {/* Confirmation Dialog using Accessible Shared Modal */}
      <Modal
        isOpen={Boolean(confirmToggle)}
        onClose={() => setConfirmToggle(null)}
        disableClose={toggleLoading}
        titleId="confirm-toggle-user-title"
        title={
          confirmToggle?.is_active !== 0
            ? 'Nonaktifkan Akun Staf?'
            : 'Aktifkan Kembali Akun Staf?'
        }
        icon={
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center">
            <Power className="w-4 h-4" aria-hidden="true" />
          </div>
        }
        maxWidth="max-w-sm"
      >
        {confirmToggle && (
          <div className="p-5 space-y-5">
            <p className="text-sm text-slate-700 leading-relaxed">
              {confirmToggle.is_active !== 0
                ? `Akun ${confirmToggle.name} (${confirmToggle.role}) tidak akan dapat login ke sistem klinik lagi. Data rekam medis historis tetap tersimpan utuh.`
                : `Akun ${confirmToggle.name} (${confirmToggle.role}) akan diizinkan kembali untuk login dan bertugas.`}
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setConfirmToggle(null)}
                disabled={toggleLoading}
                className="min-h-[38px] px-4 py-1.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleExecuteToggle}
                disabled={toggleLoading}
                className={`min-h-[38px] px-4 py-1.5 rounded-xl text-sm font-semibold text-white transition cursor-pointer disabled:opacity-50 ${
                  confirmToggle.is_active !== 0
                    ? 'bg-rose-700 hover:bg-rose-800'
                    : 'bg-emerald-700 hover:bg-emerald-800'
                }`}
              >
                {toggleLoading
                  ? 'Memproses...'
                  : confirmToggle.is_active !== 0
                  ? 'Ya, Nonaktifkan'
                  : 'Ya, Aktifkan'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <UserModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        userToEdit={selectedUser}
        onSaved={handleRefreshUsers}
      />
    </div>
  );
}
