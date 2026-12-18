require("dotenv").config();
const sequelize = require("../src/config/database");
const User = require("../src/models/User");
const { hashPassword } = require("../src/utils/account");

async function main() {
  try {
    await sequelize.authenticate();
    const existing = await User.findOne({ where: { role: "owner" }, attributes: ["id"] });
    if (existing) {
      console.log("Owner sudah tersedia. Tidak ada data atau password yang diubah.");
      return;
    }
    const password = process.env.OWNER_BOOTSTRAP_PASSWORD;
    if (!password) {
      console.error("OWNER_BOOTSTRAP_PASSWORD wajib tersedia untuk bootstrap pertama.");
      process.exitCode = 1;
      return;
    }
    await User.create({
      name: "Owner ORLIN",
      username: "owner",
      email: null,
      passwordHash: await hashPassword(password),
      role: "owner",
      isActive: true,
      mustChangePassword: true,
    }, { logging: false });
    console.log("Owner berhasil dibuat. Login dengan password bootstrap dan ganti password.");
  } catch (error) {
    console.error("Bootstrap owner gagal:", error.name);
    if (error.status === 400) console.error(error.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

main();
