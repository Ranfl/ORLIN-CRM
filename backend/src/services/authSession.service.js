const { randomUUID } = require("node:crypto");
const { Op } = require("sequelize");
const AuthSession = require("../models/AuthSession");
const { generateToken, verifyToken } = require("../utils/jwt");

async function createSession(user, transaction, tabHash) {
  const id = randomUUID();
  const token = generateToken(user, id, tabHash);
  const { exp } = verifyToken(token);
  const expiresAt = new Date(exp * 1000);
  await AuthSession.create({ id, userId: user.id, expiresAt }, { transaction });
  return { token, expiresAt };
}

async function revokeSession(id, userId, transaction) {
  await AuthSession.update(
    { revokedAt: new Date() },
    { where: { id, userId, revokedAt: null }, transaction },
  );
}

async function revokeAllSessions(userId, transaction) {
  await AuthSession.update(
    { revokedAt: new Date() },
    { where: { userId, revokedAt: null }, transaction },
  );
}

// Cleanup only long-expired authentication metadata, never business records.
async function pruneExpiredSessions(userId, transaction) {
  await AuthSession.destroy({
    where: {
      userId,
      expiresAt: { [Op.lt]: new Date(Date.now() - 30 * 86400 * 1000) },
    },
    transaction,
  });
}

module.exports = {
  createSession,
  revokeSession,
  revokeAllSessions,
  pruneExpiredSessions,
};
