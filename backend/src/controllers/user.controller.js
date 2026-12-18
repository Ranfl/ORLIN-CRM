const bcrypt = require("bcryptjs");
const sequelize = require("../config/database");
const User = require("../models/User");
const { UniqueConstraintError } = require("sequelize");
const {
  checkBody, validateUsername, validateName, validateEmail, validateId,
  hashPassword, publicUser, publicFields, httpError,
} = require("../utils/account");
const { revokeAllSessions } = require("../services/authSession.service");

const handleError = (error, next) =>
  next(error instanceof UniqueConstraintError
    ? httpError(409, "Username sudah digunakan.")
    : error);

const getUsers = async (req, res, next) => {
  try {
    const users = await User.findAll({
      attributes: publicFields,
      order: [["id", "ASC"]],
    });
    return res.json({ success: true, data: users.map(publicUser) });
  } catch (error) {
    return next(error);
  }
};

// Purposefully only staff targets can be edited, reset, or deactivated.
const findStaffForUpdate = async (id, transaction) => {
  const user = await User.findByPk(validateId(id), {
    transaction,
    lock: transaction.LOCK.UPDATE,
    logging: false,
  });
  if (!user) throw httpError(404, "Pengguna tidak ditemukan.");
  if (user.role !== "staff") throw httpError(403, "Akun owner tidak dapat diubah melalui manajemen staff.");
  return user;
};

const createStaff = async (req, res, next) => {
  try {
    checkBody(req.body, ["name", "username", "email", "password"], ["name", "username", "password"]);

    const { name, username, email = null, password } = req.body;
    const values = {
      name: validateName(name),
      username: validateUsername(username),
      email: validateEmail(email),
      passwordHash: await hashPassword(password),
      role: "staff",
      isActive: true,
      mustChangePassword: true,
    };

    const user = await User.create(values, { logging: false });
    return res.status(201).json({
      success: true,
      message: "Akun staff berhasil dibuat. Staff wajib mengganti password saat login pertama.",
      data: publicUser(user),
    });
  } catch (error) {
    return handleError(error, next);
  }
};

const updateStaff = async (req, res, next) => {
  try {
    checkBody(req.body, ["name", "username", "email"]);
    if (!Object.keys(req.body).length) throw httpError(400, "Tidak ada field yang diubah.");

    const changes = {};
    if (Object.hasOwn(req.body, "name")) changes.name = validateName(req.body.name);
    if (Object.hasOwn(req.body, "username")) changes.username = validateUsername(req.body.username);
    if (Object.hasOwn(req.body, "email")) changes.email = validateEmail(req.body.email);

    const result = await sequelize.transaction(async (transaction) => {
      const user = await findStaffForUpdate(req.params.id, transaction);
      await user.update(changes, { transaction, logging: false });
      return publicUser(user);
    });

    return res.json({ success: true, message: "Data staff berhasil diperbarui.", data: result });
  } catch (error) {
    return handleError(error, next);
  }
};

const setStaffStatus = async (req, res, next) => {
  try {
    checkBody(req.body, ["isActive"], ["isActive"]);
    const { isActive } = req.body;
    if (typeof isActive !== "boolean") throw httpError(400, "isActive harus boolean.");

    const result = await sequelize.transaction(async (transaction) => {
      const user = await findStaffForUpdate(req.params.id, transaction);
      if (user.isActive !== isActive) {
        await user.update({ isActive }, { transaction, logging: false });
      }
      // Revocation is permanent even if the staff account is reactivated.
      if (!isActive) await revokeAllSessions(user.id, transaction);
      return publicUser(user);
    });

    return res.json({
      success: true,
      message: isActive ? "Akun staff aktif." : "Akun staff dinonaktifkan dan sesi dicabut.",
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};

const resetStaffPassword = async (req, res, next) => {
  try {
    checkBody(req.body, ["newPassword"], ["newPassword"]);
    const passwordHash = await hashPassword(req.body.newPassword);

    await sequelize.transaction(async (transaction) => {
      const user = await findStaffForUpdate(req.params.id, transaction);
      if (await bcrypt.compare(req.body.newPassword, user.passwordHash)) {
        throw httpError(400, "Password sementara harus berbeda dari password sebelumnya.");
      }
      await user.update({ passwordHash, mustChangePassword: true }, { transaction, logging: false });
      await revokeAllSessions(user.id, transaction);
    });

    return res.json({
      success: true,
      message: "Password sementara berhasil diatur. Seluruh sesi lama dicabut.",
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = { getUsers, createStaff, updateStaff, setStaffStatus, resetStaffPassword };
