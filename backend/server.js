require("dotenv").config();

const app = require("./src/app");
const sequelize = require("./src/config/database");
const { startScheduler } = require("./src/services/scheduler.service");

const PORT = process.env.PORT || 3000;

const startServer = async () => {
  try {
    console.log("=================================");
    console.log("Starting ORLIN CRM Backend...");
    console.log("=================================");

    await sequelize.authenticate();

    console.log("MySQL connection established.");
    const qi=sequelize.getQueryInterface();
    for(const [table,columns] of Object.entries({customers:["whatsapp_consent_at","email_consent_at"],campaign_delivery_logs:["claimed_at"],campaigns:["live_authorized_at","checkout_offer","checkout_approved_at","checkout_revoked_at","campaign_policy_version","deleted_at","voucher_code","email_image_key","email_image_data"],transactions:["other_fee","promotion_discount","promo_campaign_id","promotion_snapshot"]})){
      const schema=await qi.describeTable(table);
      if(columns.some(name=>!schema[name])||(table==="campaigns"&&!String(schema.promotion_type?.type).includes("'none'"))||(table==="campaign_delivery_logs"&&require("./src/utils/liveDeliveryPolicy").STATES.some(state=>!String(schema.status?.type).includes(state))))throw new Error("Schema belum siap. Jalankan migrasi checkout, live delivery dan install-campaign-revisions.js setelah backup.");
    }

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV}`);
      console.log(`API: http://localhost:${PORT}/api`);
      startScheduler();
    });
  } catch (error) {
    console.error("Failed to start application.");
    console.error(error);

    process.exit(1);
  }
};

startServer();
