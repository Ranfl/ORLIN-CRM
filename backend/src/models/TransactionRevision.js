const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const TransactionRevision = sequelize.define("TransactionRevision", {
  id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
  transactionId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, field: "transaction_id" },
  actorUserId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true, field: "actor_user_id" },
  revision: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  action: { type: DataTypes.ENUM("corrected", "cancelled"), allowNull: false },
  beforeData: { type: DataTypes.JSON, allowNull: false, field: "before_data" },
  afterData: { type: DataTypes.JSON, allowNull: false, field: "after_data" },
}, { tableName: "transaction_revisions", timestamps: true, createdAt: "created_at", updatedAt: false });
TransactionRevision.belongsTo(require("./User"),{foreignKey:"actorUserId",as:"actor"});
module.exports = TransactionRevision;
