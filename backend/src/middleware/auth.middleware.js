const { Op } = require("sequelize");
const User = require("../models/User");
const AuthSession = require("../models/AuthSession");
const { verifyToken } = require("../utils/jwt");
const { cookieName } = require("../utils/authCookie");
const { publicFields } = require("../utils/account");

const unauthorized = (res) =>
  res.status(401).json({
    success: false,
    message: "Invalid or expired session",
  });

const buildAuthenticate =
  (allowPasswordChange = false) =>
  async (req, res, next) => {
    const token = req.cookies?.[cookieName];
    if (!token) return unauthorized(res);

    let decoded;
    try {
      decoded = verifyToken(token);
    } catch (error) {
      if (
        ["JsonWebTokenError", "TokenExpiredError", "NotBeforeError"].includes(
          error.name,
        )
      ) {
        return unauthorized(res);
      }
      return next(error);
    }

    if (
      !decoded ||
      typeof decoded !== "object" ||
      !Number.isInteger(decoded.exp) ||
      typeof decoded.id !== "string" ||
      !/^[1-9]\d{0,19}$/.test(decoded.id) ||
      BigInt(decoded.id) > 18446744073709551615n ||
      typeof decoded.jti !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        decoded.jti,
      )
    )
      return unauthorized(res);

    try {
      const session = await AuthSession.findOne({
        where: {
          id: decoded.jti,
          userId: decoded.id,
          revokedAt: null,
          expiresAt: { [Op.gt]: new Date() },
        },
      });
      if (!session) return unauthorized(res);

      const user = await User.findByPk(decoded.id, {
        attributes: publicFields,
      });
      if (!user || !user.isActive || !["owner", "staff"].includes(user.role)) {
        return unauthorized(res);
      }

      if (user.mustChangePassword && !allowPasswordChange) {
        return res.status(403).json({
          success: false,
          code: "PASSWORD_CHANGE_REQUIRED",
          message: "Password wajib diganti sebelum menggunakan sistem.",
        });
      }

      req.user = user;
      req.authSessionId = session.id;
      return next();
    } catch (error) {
      return next(error);
    }
  };

const authenticate = buildAuthenticate();
const authenticateForAccount = buildAuthenticate(true);

const authorize =
  (...roles) =>
  (req, res, next) => {
    if (!req.user) return unauthorized(res);
    if (!roles.includes(req.user.role)) {
      return res
        .status(403)
        .json({ success: false, message: "Access forbidden" });
    }
    return next();
  };

module.exports = { authenticate, authenticateForAccount, authorize };
