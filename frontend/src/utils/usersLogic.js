import {sortRows} from './tableSorting.js';

export function userId(value) {
  if (typeof value === 'number' && !Number.isSafeInteger(value)) throw new Error('ID pengguna tidak valid.');
  if (!['number','string'].includes(typeof value) || !/^[1-9]\d{0,19}$/.test(String(value)) ||
      BigInt(value) > 18446744073709551615n) throw new Error('ID pengguna tidak valid.');
  return String(value);
}
export function staffTarget(user) {
  if (user?.role !== 'staff') throw new Error('Akun Owner tidak dapat diubah melalui manajemen staff.');
  return userId(user.id);
}
export function profilePayload(form) {
  const name = form.name.trim(), username = form.username.trim(), email = form.email.trim();
  if (!name || name.length > 100) throw new Error('Nama wajib diisi, maksimal 100 karakter.');
  if (!/^[a-zA-Z0-9_.-]{3,100}$/.test(username)) throw new Error('Username harus 3–100 karakter (huruf, angka, titik, garis bawah, atau strip).');
  if (email && (email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) throw new Error('Format email tidak valid.');
  return {name, username, email: email || null};
}
export function passwordPayload(password, confirmation) {
  if (typeof password !== 'string' || [...password].length < 15 || !password.trim() ||
      new TextEncoder().encode(password).length > 72 || password.includes('\u0000'))
    throw new Error('Password sementara minimal 15 karakter dan maksimal 72 byte UTF-8.');
  if (password !== confirmation) throw new Error('Konfirmasi password tidak sama.');
  return password;
}
export function summarizeUsers(users) {
  return {total:users.length, active:users.filter(u=>u.isActive===true).length,
    inactive:users.filter(u=>u.isActive===false).length, staff:users.filter(u=>u.role==='staff').length};
}
export function filterUserList(users, role, status, search) {
  const q=search.trim().toLowerCase();
  return users.filter(u=>(role==='all'||u.role===role) &&
    (status==='all'||(status==='active' ? u.isActive===true : u.isActive===false)) &&
    (!q||[u.name,u.username,u.email].some(v=>String(v??'').toLowerCase().includes(q))));
}
export function sortUserList(users,sort) {
  return sortRows(users,sort,{
    name:u=>u.name,
    role:u=>u.role==='owner'?'Owner':'Staff',
    status:u=>u.isActive?'Aktif':'Nonaktif',
    password:u=>u.mustChangePassword?'Wajib ganti password':'Password telah diatur',
    created_at:{type:'date',get:u=>u.created_at},
  });
}
export function validateUserList(data) {
  if (!Array.isArray(data)) throw new Error('Respons daftar pengguna tidak valid.');
  for (const u of data) {
    userId(u?.id);
    if (!['owner','staff'].includes(u.role) || typeof u.name!=='string' || typeof u.username!=='string' ||
        typeof u.isActive!=='boolean' || typeof u.mustChangePassword!=='boolean')
      throw new Error('Respons daftar pengguna tidak sesuai kontrak.');
  }
  return data;
}
