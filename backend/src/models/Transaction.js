const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Transaction = sequelize.define(
  "Transaction",
  {
    id: {
      type: DataTypes.BIGINT.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },

    transactionCode: {
      type: DataTypes.STRING(40),
      allowNull: false,
      unique: true,
      field: "transaction_code",
    },

    customerId: {
      type: DataTypes.BIGINT.UNSIGNED,
      allowNull: false,
      field: "customer_id",
    },

    transactionDate: {
      type: DataTypes.DATE,
      allowNull: false,
      field: "transaction_date",
    },

    totalAmount: {
      type: DataTypes.DECIMAL(15, 2),
      allowNull: false,
      defaultValue: 0,
      field: "total_amount",
    },

    otherFee: { type: DataTypes.DECIMAL(15,2), allowNull: false, defaultValue: 0, field:"other_fee" },
    promotionDiscount: { type: DataTypes.DECIMAL(15,2), allowNull: false, defaultValue: 0, field:"promotion_discount" },
    promoCampaignId: { type: DataTypes.BIGINT.UNSIGNED, allowNull:true, field:"promo_campaign_id" },
    promotionSnapshot: { type: DataTypes.JSON, allowNull:true, field:"promotion_snapshot" },

    source: {
      type: DataTypes.ENUM("historical_import", "manual"),
      allowNull: false,
      defaultValue: "manual",
    },

    status: {
      type: DataTypes.ENUM("completed", "cancelled"),
      allowNull: false,
      defaultValue: "completed",
    },

    revision: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },

    cancelledAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "cancelled_at",
    },

    cancelledBy: {
      type: DataTypes.BIGINT.UNSIGNED,
      allowNull: true,
      field: "cancelled_by",
    },

    cancellationReason: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: "cancellation_reason",
    },

    createdBy: {
      type: DataTypes.BIGINT.UNSIGNED,
      allowNull: true,
      field: "created_by",
    },
  },
  {
    tableName: "transactions",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  },
);

module.exports = Transaction;
