const { Sequelize } = require("sequelize");

const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    dialect: "mysql",

    logging: process.env.NODE_ENV === "development" && process.env.DB_LOG_SQL === "true" ? console.log : false,

    pool: {
      max: 10,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },

    timezone: "+07:00",

    define: {
      timestamps: true,
      underscored: true,
      freezeTableName: true,
    },
  },
);

module.exports = sequelize;
