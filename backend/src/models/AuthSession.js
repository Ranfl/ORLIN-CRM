const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const AuthSession = sequelize.define("AuthSession", {
  id: { type: DataTypes.CHAR(36), primaryKey: true },
  userId: {
    type: DataTypes.BIGINT.UNSIGNED,
    allowNull: false,
    field: "user_id",
  },
  expiresAt: {
    type: DataTypes.DATE(3),
    allowNull: false,
    field: "expires_at",
  },
  revokedAt: {
    type: DataTypes.DATE(3),
    allowNull: true,
    field: "revoked_at",
  },
}, {
  tableName: "auth_sessions",
  timestamps: true,
  createdAt: "created_at",
  updatedAt: false,
});

module.exports = AuthSession;
