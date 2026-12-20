const bcrypt = require("bcryptjs");
const { Op } = require("sequelize");
const sequelize = require("../config/database");
const User = require("../models/User");
const AuthSession = require("../models/AuthSession");
const {
  setAuthCookie,
  clearAuthCookie,
  createSessionKey,
  sessionKeyHash,
  countTabCookies,
  MAX_TAB_COOKIES,
} = require("../utils/authCookie");
const {
  createSession,
  revokeSession,
  revokeAllSessions,
  pruneExpiredSessions,
} = require("../services/authSession.service");
const {
  checkBody,
  validLoginPassword,
  validateNewPassword,
  hashPassword,
  publicUser,
  httpError,
} = require("../utils/account");

// A dummy bcrypt hash used for accounts that do not exist; not an account credential.
const DUMMY_HASH =
  "$2b$12$6QVxgAAJO2ufU1Io0ohVP.dzDKe90z5TVSbeFGtAAO1lZmIK8dsHG";

const login = async (req, res, next) => {
  try {
    checkBody(req.body, ["username", "password"], ["username", "password"]);
    const { username, password } = req.body;
    if (
      typeof username !== "string" ||
      !username.trim() ||
      username.trim().length > 100 ||
      !validLoginPassword(password)
    ) {
      throw httpError(400, "Username atau password tidak valid.");
    }

    const result = await sequelize.transaction(async (transaction) => {
      // Serializes session issuance with password reset/deactivation.
      const user = await User.findOne({
        where: { username: username.trim() },
        transaction,
        lock: transaction.LOCK.UPDATE,
        logging: false,
      });

      const validPassword = await bcrypt.compare(
        password,
        user?.passwordHash || DUMMY_HASH,
      );
      if (
        !user ||
        !validPassword ||
        !user.isActive ||
        !["owner", "staff"].includes(user.role)
      )
        return null;

      // Browser cookie headers have finite capacity. Never evict another active tab.
      if (countTabCookies(req) >= MAX_TAB_COOKIES) {
        throw httpError(
          429,
          "Terlalu banyak sesi pada browser ini. Logout dari tab lain, atau hapus cookie situs jika semua tab sudah ditutup.",
        );
      }
      const sessionKey = createSessionKey();
      const tabHash = sessionKeyHash(sessionKey);
      await pruneExpiredSessions(user.id, transaction);
      const session = await createSession(user, transaction, tabHash);
      return { user: publicUser(user), sessionKey, tabHash, ...session };
    });

    if (!result) {
      return res.status(401).json({
        success: false,
        message: "Username atau password salah, atau akun tidak aktif.",
      });
    }

    setAuthCookie(res, result.tabHash, result.token, result.expiresAt);
    return res.status(200).json({
      success: true,
      message: "Login berhasil",
      data: { user: result.user, sessionKey: result.sessionKey },
    });
  } catch (error) {
    return next(error);
  }
};

const me = (req, res) =>
  res.status(200).json({
    success: true,
    data: { user: publicUser(req.user) },
  });

const logout = async (req, res, next) => {
  try {
    await revokeSession(req.authSessionId, req.user.id);
    clearAuthCookie(res, req.authTabHash);
    return res.status(200).json({ success: true, message: "Logout berhasil" });
  } catch (error) {
    return next(error);
  }
};

const changePassword = async (req, res, next) => {
  try {
    checkBody(
      req.body,
      ["currentPassword", "newPassword"],
      ["currentPassword", "newPassword"],
    );
    const { currentPassword, newPassword } = req.body;
    if (!validLoginPassword(currentPassword)) {
      throw httpError(400, "Password saat ini tidak valid.");
    }
    validateNewPassword(newPassword);

    await sequelize.transaction(async (transaction) => {
      const user = await User.findByPk(req.user.id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
        logging: false,
      });
      if (!user || !user.isActive) throw httpError(401, "Sesi tidak valid.");

      // Re-check after locking the user, since another request may have
      // revoked the session after authentication middleware ran.
      const session = await AuthSession.findOne({
        where: {
          id: req.authSessionId,
          userId: user.id,
          revokedAt: null,
          expiresAt: { [Op.gt]: new Date() },
        },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!session) throw httpError(401, "Sesi tidak valid.");

      if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
        throw httpError(400, "Password saat ini salah.");
      }
      if (await bcrypt.compare(newPassword, user.passwordHash)) {
        throw httpError(
          400,
          "Password baru harus berbeda dari password sebelumnya.",
        );
      }

      await user.update(
        {
          passwordHash: await hashPassword(newPassword),
          mustChangePassword: false,
        },
        { transaction, logging: false },
      );

      await revokeAllSessions(user.id, transaction);
    });

    clearAuthCookie(res, req.authTabHash);
    return res.status(200).json({
      success: true,
      message: "Password berhasil diganti. Silakan login kembali.",
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = { login, me, logout, changePassword };
