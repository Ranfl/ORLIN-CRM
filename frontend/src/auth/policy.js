export function validateLogin(username, password) {
  if (!username.trim() || username.trim().length > 100)
    return 'Username wajib diisi, maksimal 100 karakter.';
  if (!password || password.includes('\u0000') || new TextEncoder().encode(password).length > 72)
    return 'Password tidak valid (maksimal 72 byte UTF-8).';
  return '';
}

export function validatePasswordChange(current, next, confirmation) {
  if (!current || current.includes('\u0000') || new TextEncoder().encode(current).length > 72)
    return 'Password saat ini tidak valid.';
  if ([...next].length < 15 || !next.trim() || next.includes('\u0000') ||
      new TextEncoder().encode(next).length > 72)
    return 'Password baru minimal 15 karakter dan maksimal 72 byte UTF-8.';
  if (next === current) return 'Password baru harus berbeda dari password saat ini.';
  if (next !== confirmation) return 'Konfirmasi password belum sama.';
  return '';
}
