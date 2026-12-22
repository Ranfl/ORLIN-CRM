const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Customer = sequelize.define(
  "Customer",
  {
    id: {
      type: DataTypes.BIGINT.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },

    customerCode: {
      type: DataTypes.STRING(30),
      allowNull: false,
      unique: true,
      field: "customer_code",
    },

    name: {
      type: DataTypes.STRING(150),
      allowNull: false,
    },

    whatsapp: {
      type: DataTypes.STRING(30),
      allowNull: true,
    },

    email: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },

    whatsappConsentAt: {type: DataTypes.DATE(3), allowNull: true, field: "whatsapp_consent_at"},
    emailConsentAt: {type: DataTypes.DATE(3), allowNull: true, field: "email_consent_at"},

    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      field: "is_active",
    },
  },
  {
    tableName: "customers",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  },
);

module.exports = Customer;
