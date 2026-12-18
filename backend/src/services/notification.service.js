const { Notification, User } = require("../models");
const sequelize = require("../config/database");
const { QueryTypes } = require("sequelize");
const { weekBounds } = require("../utils/calendarPolicy");
const { formatWib, addDays } = require("../utils/businessDate");

async function fanout(event, transaction) {
  if (!transaction) return sequelize.transaction((t) => fanout(event, t));
  const { notificationType, title, message, referenceType, referenceId } =
    event;
  const dedupeKey = [notificationType, referenceType, referenceId].join(":");
  if (referenceId == null || !referenceType)
    throw new Error("Notification requires stable reference.");
  const users = await User.findAll({
    where: { isActive: true },
    attributes: ["id"],
    transaction,
    lock: transaction.LOCK.UPDATE,
    order: [["id", "ASC"]],
  });
  let created = 0,
    skipped = 0;
  for (const user of users) {
    const existing = await Notification.findOne({
      where: { userId: user.id, notificationType, referenceType, referenceId },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (existing) {
      skipped++;
      continue;
    }
    const [, inserted] = await Notification.findOrCreate({
      where: { userId: user.id, dedupeKey },
      defaults: {
        notificationType,
        title,
        message,
        referenceType,
        referenceId,
        isRead: false,
        readAt: null,
      },
      transaction,
    });
    if (inserted) created++;
    else skipped++;
  }
  return { created, skipped };
}
async function generateWeeklyNewCustomerNotification(
  { weekStart },
  transaction,
  now = new Date(),
) {
  const period = weekBounds(weekStart, formatWib(now));
  if (!transaction)
    return sequelize.transaction((t) =>
      generateWeeklyNewCustomerNotification({ weekStart }, t, now),
    );
  const [row] = await sequelize.query(
    `
    SELECT COUNT(*) AS total FROM (
      SELECT customer_id, MIN(transaction_date) AS first_visit
      FROM transactions WHERE status='completed'
      GROUP BY customer_id
      HAVING MIN(transaction_date)>=:startDate AND MIN(transaction_date)<:endExclusive
    ) AS first_visits
  `,
    {
      replacements: {
        startDate: period.weekStart + " 00:00:00",
        endExclusive: addDays(period.weekEnd, 1) + " 00:00:00",
      },
      type: QueryTypes.SELECT,
      transaction,
    },
  );
  const totalNewCustomers = Number(row.total);
  const notification = await fanout(
    {
      notificationType: "weekly_new_customer",
      title: "Customer Baru Mingguan",
      message: `${totalNewCustomers} pelanggan melakukan kunjungan pertama pada ${period.weekStart} sampai ${period.weekEnd} (WIB).`,
      referenceType: "weekly_customer_summary",
      referenceId: Number(weekStart.replaceAll("-", "")),
    },
    transaction,
  );
  return { period, totalNewCustomers, notification };
}
module.exports = {
  createNotificationForAllUsers: fanout,
  generateWeeklyNewCustomerNotification,
};
