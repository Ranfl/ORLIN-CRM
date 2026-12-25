const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Campaign = sequelize.define(
  "Campaign",
  {
    id: {
      type: DataTypes.BIGINT.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },

    campaignCode: {
      type: DataTypes.STRING(40),
      allowNull: false,
      unique: true,
      field: "campaign_code",
    },

    campaignName: {
      type: DataTypes.STRING(150),
      allowNull: false,
      field: "campaign_name",
    },

    analysisRunId: {
      type: DataTypes.BIGINT.UNSIGNED,
      allowNull: false,
      field: "analysis_run_id",
    },

    segmentId: {
      type: DataTypes.BIGINT.UNSIGNED,
      allowNull: false,
      field: "segment_id",
    },

    promotionStrategyId: {
      type: DataTypes.BIGINT.UNSIGNED,
      allowNull: true,
      field: "promotion_strategy_id",
    },

    promotionType: {
      type: DataTypes.ENUM(
        "discount",
        "cashback",
        "voucher",
        "bundling",
        "other",
        "none",
      ),
      allowNull: false,
      field: "promotion_type",
    },

    promotionValue: {
      type: DataTypes.DECIMAL(15, 2),
      allowNull: true,
      field: "promotion_value",
    },

    promotionUnit: {
      type: DataTypes.ENUM("percent", "amount"),
      allowNull: true,
      field: "promotion_unit",
    },

    offerDescription: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "offer_description",
    },

    startDatetime: {
      type: DataTypes.DATE,
      allowNull: false,
      field: "start_datetime",
    },

    endDatetime: {
      type: DataTypes.DATE,
      allowNull: false,
      field: "end_datetime",
    },

    whatsappEnabled: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: "whatsapp_enabled",
    },

    emailEnabled: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: "email_enabled",
    },

    whatsappMessage: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "whatsapp_message",
    },

    emailSubject: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: "email_subject",
    },

    emailBody: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "email_body",
    },

    deliveryMode: {
      type: DataTypes.ENUM("simulation", "test", "live"),
      allowNull: false,
      defaultValue: "simulation",
      field: "delivery_mode",
    },

    status: {
      type: DataTypes.ENUM(
        "draft",
        "scheduled",
        "active",
        "completed",
        "cancelled",
      ),
      allowNull: false,
      defaultValue: "draft",
    },

    targetsFrozenAt: {
      type: DataTypes.DATE(3),
      allowNull: true,
      field: "targets_frozen_at",
    },
    simulatedAt: {
      type: DataTypes.DATE(3),
      allowNull: true,
      field: "simulated_at",
    },
    liveAuthorizedAt: { type: DataTypes.DATE(3), allowNull: true, field: "live_authorized_at" },
    scheduledAt: {
      type: DataTypes.DATE(3),
      allowNull: true,
      field: "scheduled_at",
    },
    startedAt: {
      type: DataTypes.DATE(3),
      allowNull: true,
      field: "started_at",
    },
    completedAt: {
      type: DataTypes.DATE(3),
      allowNull: true,
      field: "completed_at",
    },
    cancelledAt: {
      type: DataTypes.DATE(3),
      allowNull: true,
      field: "cancelled_at",
    },
    lastTransitionSource: {
      type: DataTypes.ENUM("manual", "scheduler"),
      allowNull: true,
      field: "last_transition_source",
    },
    lastTransitionReason: {
      type: DataTypes.STRING(100),
      allowNull: true,
      field: "last_transition_reason",
    },

    policyVersion: { type: DataTypes.TINYINT.UNSIGNED, allowNull: true, field: "campaign_policy_version" },
    deletedAt: { type: DataTypes.DATE(3), allowNull: true, field: "deleted_at" },
    voucherCode: { type: DataTypes.STRING(32), allowNull: true, unique: true, field: "voucher_code" },
    emailImageKey: { type: DataTypes.STRING(48), allowNull: true, unique: true, field: "email_image_key" },
    emailImageData: { type: DataTypes.BLOB("medium"), allowNull: true, field: "email_image_data" },

    checkoutOffer: { type: DataTypes.JSON, allowNull: true, field: "checkout_offer" },
    checkoutApprovedAt: { type: DataTypes.DATE(3), allowNull: true, field: "checkout_approved_at" },
    checkoutRevokedAt: { type: DataTypes.DATE(3), allowNull: true, field: "checkout_revoked_at" },

    createdBy: {
      type: DataTypes.BIGINT.UNSIGNED,
      allowNull: true,
      field: "created_by",
    },
  },
  {
    tableName: "campaigns",
    defaultScope: { attributes: { exclude: ["emailImageData"] } },

    timestamps: true,

    createdAt: "created_at",
    updatedAt: "updated_at",
  },
);

module.exports = Campaign;
