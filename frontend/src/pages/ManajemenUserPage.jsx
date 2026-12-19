import React, { useMemo, useState } from 'react';
import { INITIAL_USERS } from '../data/mockData';
import { computeUserStats, filterUsers, getInitials } from '../utils/crmLogic';

const ROLE_TABS = [
  { id: 'all', label: 'Semua User' },
  { id: 'Owner', label: 'Owner / Super Admin' },
  { id: 'Staff', label: 'Kasir / Staff' },
];

export default function ManajemenUserPage({ globalSearch = '', onShowToast }) {
  const [users, setUsers] = useState(INITIAL_USERS);
  const [roleFilter, setRoleFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalMode, setModalMode] = useState(null); // null | 'create' | 'edit'
  const [editingUser, setEditingUser] = useState(null);
  const [formState, setFormState] = useState({
    name: '',
    email: '',
    role: 'Staff',
    status: 'Active',
  });

  const stats = useMemo(() => computeUserStats(users), [users]);
  const effectiveSearch = searchQuery || globalSearch;

  const filtered = useMemo(
    () => filterUsers(users, roleFilter, effectiveSearch),
    [users, roleFilter, effectiveSearch]
  );

  const openCreate = () => {
    setFormState({ name: '', email: '', role: 'Staff', status: 'Active' });
    setEditingUser(null);
    setModalMode('create');
  };

  const openEdit = (u) => {
    setFormState({
      name: u.name,
      email: u.email,
      role: u.role,
      status: u.status,
    });
    setEditingUser(u);
    setModalMode('edit');
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!formState.name.trim() || !formState.email.trim()) return;
    const roleLabel = formState.role === 'Owner' ? 'Owner / Super Admin' : 'Kasir / Staff';
    if (modalMode === 'create') {
      const created = {
        id: Date.now(),
        name: formState.name.trim(),
        email: formState.email.trim(),
        role: formState.role,
        roleLabel,
        status: formState.status,
        lastActive: 'Baru saja · Terdaftar',
        initials: getInitials(formState.name),
      };
      setUsers((prev) => [created, ...prev]);
      onShowToast?.(`Akun "${created.name}" (${roleLabel}) berhasil ditambahkan.`);
    } else if (modalMode === 'edit' && editingUser) {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === editingUser.id
            ? {
                ...u,
                ...formState,
                roleLabel,
                initials: getInitials(formState.name),
              }
            : u
        )
      );
      onShowToast?.(`Data pengguna "${formState.name}" berhasil diperbarui.`);
    }
    setModalMode(null);
  };

  const toggleUserStatus = (u) => {
    const nextStatus = u.status === 'Active' ? 'Inactive' : 'Active';
    setUsers((prev) =>
      prev.map((item) => (item.id === u.id ? { ...item, status: nextStatus } : item))
    );
    onShowToast?.(
      `Akun ${u.name} ${nextStatus === 'Active' ? 'diaktifkan kembali' : 'dinonaktifkan'}.`
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-on-surface">
            Manajemen User &amp; Hak Akses
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Atur akun pengelola Owner dan Kasir/Staff operasional ORLIN Salon Atelier.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm hover:opacity-95 cursor-pointer self-start sm:self-auto"
        >
          <span className="material-symbols-outlined text-[18px]">person_add</span>
          <span>+ Tambah User</span>
        </button>
      </div>

      {/* 3 Dynamic Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/20 shadow-xs">
          <div className="text-xs font-medium text-on-surface-variant">Total Akun Terdaftar</div>
          <div className="font-serif text-3xl font-bold text-on-surface mt-1">{stats.total}</div>
          <div className="text-[11px] text-primary font-semibold mt-1">Seluruh entitas sistem</div>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/20 shadow-xs">
          <div className="text-xs font-medium text-on-surface-variant">Owner / Super Admin</div>
          <div className="font-serif text-3xl font-bold text-primary mt-1">{stats.owners}</div>
          <div className="text-[11px] text-on-surface-variant mt-1">Akses kendali penuh CRM</div>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/20 shadow-xs">
          <div className="text-xs font-medium text-on-surface-variant">Kasir / Staff Aktif</div>
          <div className="font-serif text-3xl font-bold text-emerald-700 mt-1">
            {stats.activeStaff}
          </div>
          <div className="text-[11px] text-on-surface-variant mt-1">Operasional POS Front Desk</div>
        </div>
      </div>

      {/* Filter Tabs + 5-Column Users Table */}
      <div className="bg-surface-container-lowest rounded-3xl p-5 border border-outline-variant/25 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {ROLE_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRoleFilter(tab.id)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  roleFilter === tab.id
                    ? 'bg-primary text-white'
                    : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 bg-surface-container-low border border-outline-variant/25 rounded-full px-3.5 py-2 w-full sm:w-64">
            <span className="material-symbols-outlined text-outline text-[18px]">search</span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama atau email..."
              className="bg-transparent border-none outline-none text-xs text-on-surface w-full"
              aria-label="Cari user"
            />
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-outline-variant/20">
          <table className="w-full text-left border-collapse min-w-[780px] text-xs">
            <thead>
              <tr className="bg-surface-container-low/90 border-b border-outline-variant/25 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                <th className="py-3.5 px-4">Pengguna</th>
                <th className="py-3.5 px-4">Role / Jabatan</th>
                <th className="py-3.5 px-4">Aktivitas Terakhir</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/15">
              {filtered.map((u) => (
                <tr key={u.id} className="hover:bg-surface-container-low/40 transition-colors">
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-tertiary text-white flex items-center justify-center font-bold text-xs shrink-0">
                        {u.initials}
                      </div>
                      <div>
                        <div className="font-bold text-on-surface">{u.name}</div>
                        <div className="text-[11px] text-on-surface-variant">{u.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold ${
                        u.role === 'Owner'
                          ? 'bg-primary-fixed text-on-primary-fixed-variant'
                          : 'bg-surface-container text-on-surface-variant'
                      }`}
                    >
                      {u.roleLabel}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-on-surface-variant">{u.lastActive}</td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${
                        u.status === 'Active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-stone-200 text-stone-700'
                      }`}
                    >
                      {u.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(u)}
                        className="px-2.5 py-1 rounded-full bg-surface-container-low hover:bg-primary hover:text-white font-semibold transition-colors cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onShowToast?.(`Tautan Reset Password dikirim ke ${u.email}.`)
                        }
                        className="px-2.5 py-1 rounded-full bg-surface-container-low hover:bg-surface-container font-semibold text-on-surface-variant cursor-pointer"
                      >
                        Reset Password
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleUserStatus(u)}
                        className={`px-2.5 py-1 rounded-full font-semibold cursor-pointer ${
                          u.status === 'Active'
                            ? 'bg-error-container/70 text-error hover:bg-error hover:text-white'
                            : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-700 hover:text-white'
                        }`}
                      >
                        {u.status === 'Active' ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-container-lowest rounded-3xl max-w-md w-full p-6 shadow-2xl border border-outline-variant/25 space-y-4">
            <div className="flex items-center justify-between border-b border-outline-variant/20 pb-3">
              <h2 className="font-serif text-xl font-bold text-on-surface">
                {modalMode === 'create' ? 'Tambah Pengguna Baru' : 'Edit Hak Akses Pengguna'}
              </h2>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="p-1.5 rounded-full hover:bg-surface-container-low cursor-pointer"
                aria-label="Tutup modal user"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-on-surface-variant mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  value={formState.name}
                  onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block font-bold text-on-surface-variant mb-1">Email Akun</label>
                <input
                  type="email"
                  required
                  value={formState.email}
                  onChange={(e) => setFormState((s) => ({ ...s, email: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 outline-none focus:border-primary"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-on-surface-variant mb-1">Role</label>
                  <select
                    value={formState.role}
                    onChange={(e) => setFormState((s) => ({ ...s, role: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 outline-none focus:border-primary"
                  >
                    <option value="Owner">Owner / Super Admin</option>
                    <option value="Staff">Kasir / Staff</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-on-surface-variant mb-1">Status</label>
                  <select
                    value={formState.status}
                    onChange={(e) => setFormState((s) => ({ ...s, status: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 outline-none focus:border-primary"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-outline-variant/20">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="px-4 py-2 rounded-full border border-outline-variant/30 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-primary text-white font-bold cursor-pointer"
                >
                  Simpan Pengguna
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
