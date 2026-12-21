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
    for(const [table,columns] of Object.entries({campaigns:["checkout_offer","checkout_approved_at","checkout_revoked_at"],transactions:["other_fee","promotion_discount","promo_campaign_id","promotion_snapshot"]})){
      const schema=await qi.describeTable(table);
      if(columns.some(name=>!schema[name]))throw new Error("Checkout schema belum siap. Jalankan node scripts/install-checkout-promos.js --apply setelah backup.");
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
