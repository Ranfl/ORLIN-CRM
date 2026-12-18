const bcrypt = require("bcryptjs");

const publicUser = (user) => ({
  id: user.id,
  name: user.name,
  username: user.username,
  email: user.email,
  role: user.role,
  isActive: user.isActive,
  mustChangePassword: user.mustChangePassword,
  created_at: user.created_at,
  updated_at: user.updated_at,
});

const publicFields = [
  "id", "name", "username", "email", "role", "isActive",
  "mustChangePassword", "created_at", "updated_at",
];

const httpError = (status, message) => Object.assign(new Error(message), { status });

const checkBody = (body, allowed, required = []) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw httpError(400, "Body harus berupa object JSON.");
  }
  const keys = Object.keys(body);
  if (keys.some((key) => !allowed.includes(key))) {
    throw httpError(400, "Terdapat field yang tidak diizinkan.");
  }
  if (required.some((key) => !Object.hasOwn(body, key))) {
    throw httpError(400, "Field wajib belum lengkap.");
  }
};

const validLoginPassword = (value) =>
  typeof value === "string" && value.length > 0 &&
  Buffer.byteLength(value, "utf8") <= 72 && !value.includes("\u0000");

const validateNewPassword = (value) => {
  if (!validLoginPassword(value) || [...value].length < 15 || !value.trim()) {
    throw httpError(400, "Password baru minimal 15 karakter dan maksimal 72 byte UTF-8.");
  }
  return value;
};

const hashPassword = (value) => bcrypt.hash(validateNewPassword(value), 12);

const validateUsername = (value) => {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_.-]{3,100}$/.test(value.trim())) {
    throw httpError(400, "Username harus 3-100 karakter (huruf, angka, titik, garis bawah, atau strip).");
  }
  return value.trim();
};

const validateName = (value) => {
  if (typeof value !== "string" || !value.trim() || value.trim().length > 100) {
    throw httpError(400, "Nama wajib diisi, maksimal 100 karakter.");
  }
  return value.trim();
};

const validateEmail = (value) => {
  if (value === null || value === "") return null;
  if (typeof value !== "string" || value.trim().length > 150 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
    throw httpError(400, "Format email tidak valid.");
  }
  return value.trim();
};

const validateId = (value) => {
  if (typeof value !== "string" || !/^[1-9]\d{0,19}$/.test(value) ||
      BigInt(value) > 18446744073709551615n) {
    throw httpError(400, "ID pengguna tidak valid.");
  }
  return value;
};

module.exports = {
  publicUser, publicFields, httpError, checkBody, validLoginPassword,
  validateNewPassword, hashPassword, validateUsername, validateName,
  validateEmail, validateId,
};
