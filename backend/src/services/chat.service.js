const { QueryTypes } = require("sequelize");
const { pagination } = require("../utils/coreValidation");
const { confirmLease } = require("./advisorQuota.service");
const { httpError } = require("../utils/account");

const sequelize = require("../config/database");

const { ChatSession, ChatMessage } = require("../models");

// SESSION VALIDATION
const getSessionOrFail = async (sessionId, userId) => {
  const session = await ChatSession.findOne({
    where: {
      id: sessionId,

      userId,
    },
  });

  if (!session) {
    const error = new Error("Chat session tidak ditemukan.");

    error.status = 404;

    throw error;
  }

  return session;
};

// CREATE SESSION
const createChatSession = async ({ userId, title = null }) => {
  return ChatSession.create(
    {
      userId,

      title: title?.trim() || null,
    },
    { logging: false },
  );
};

// LIST SESSIONS
const getChatSessions = async (userId, query = {}) => {
  const { page, limit, offset } = pagination(query, 50);
  const rows = await sequelize.query(
    `
        SELECT

          cs.id,

          cs.title,

          cs.created_at
            AS createdAt,

          cs.updated_at
            AS updatedAt,

          (
            SELECT
              cm.message

            FROM chat_messages cm

            WHERE
              cm.chat_session_id
              =
              cs.id

            ORDER BY
              cm.created_at DESC,
              cm.id DESC

            LIMIT 1
          ) AS lastMessage,

          (
            SELECT
              COUNT(*)

            FROM chat_messages cm

            WHERE
              cm.chat_session_id
              =
              cs.id

          ) AS totalMessages

        FROM chat_sessions cs

        WHERE
          cs.user_id
          =
          :userId

        ORDER BY
          cs.updated_at DESC,
          cs.id DESC
        LIMIT :limit OFFSET :offset
        `,
    {
      replacements: {
        userId,
        limit,
        offset,
      },

      type: QueryTypes.SELECT,
    },
  );

  const [total] = await sequelize.query(
    "SELECT COUNT(*) AS total FROM chat_sessions WHERE user_id=:userId",
    { replacements: { userId }, type: QueryTypes.SELECT },
  );
  return {
    sessions: rows.map((row) => ({
      id: Number(row.id),

      title: row.title,

      lastMessage: row.lastMessage,

      totalMessages: Number(row.totalMessages),

      createdAt: row.createdAt,

      updatedAt: row.updatedAt,
    })),
    pagination: {
      page,
      limit,
      totalData: Number(total.total),
      totalPages: Math.ceil(Number(total.total) / limit),
    },
  };
};

// GET SESSION DETAIL
const getChatSession = async (sessionId, userId) => {
  const session = await getSessionOrFail(sessionId, userId);

  return session;
};

// GET MESSAGES
const getChatMessages = async ({ sessionId, userId, page = 1, limit = 50 }) => {
  await getSessionOrFail(sessionId, userId);

  const {
    page: safePage,
    limit: safeLimit,
    offset,
  } = pagination({ page, limit }, 50);

  const { count, rows } = await ChatMessage.findAndCountAll({
    where: {
      chatSessionId: sessionId,
    },

    order: [
      ["createdAt", "ASC"],

      ["id", "ASC"],
    ],

    limit: safeLimit,

    offset,
  });

  return {
    messages: rows,

    pagination: {
      page: safePage,

      limit: safeLimit,

      totalData: count,

      totalPages: Math.ceil(count / safeLimit),
    },
  };
};

// GET AI HISTORY
const getChatHistoryForAI = async ({ sessionId, userId, limit = 12 }) => {
  await getSessionOrFail(sessionId, userId);

  const messages = await ChatMessage.findAll({
    where: {
      chatSessionId: sessionId,
    },

    order: [
      ["createdAt", "DESC"],

      ["id", "DESC"],
    ],

    limit,
  });
  return messages.reverse();
};

// GENERATE TITLE
const generateSessionTitle = (message) => {
  const clean = message.replace(/\s+/g, " ").trim();

  if (clean.length <= 80) {
    return clean;
  }

  return clean.slice(0, 77) + "...";
};

// SAVE CONVERSATION TURN
const saveConversationTurn = async ({
  sessionId,
  userId,
  token,
  userMessage,
  assistantMessage,
}) =>
  sequelize.transaction(async (transaction) => {
    await confirmLease(userId, token, transaction);
    const session = sessionId
      ? await ChatSession.findOne({
          where: { id: sessionId, userId },
          transaction,
          lock: transaction.LOCK.UPDATE,
        })
      : await ChatSession.create({ userId, title: null }, { transaction });
    if (!session) throw httpError(404, "Chat session tidak ditemukan.");
    await ChatMessage.bulkCreate(
      [
        { chatSessionId: session.id, role: "user", message: userMessage },
        {
          chatSessionId: session.id,
          role: "assistant",
          message: assistantMessage,
        },
      ],
      { transaction, logging: false },
    );
    await session.update(
      {
        updatedAt: new Date(),
        ...(!session.title ? { title: generateSessionTitle(userMessage) } : {}),
      },
      { transaction, logging: false },
    );
    return session;
  });

// UPDATE TITLE
const updateChatSessionTitle = async ({ sessionId, userId, title }) =>
  sequelize.transaction(async (transaction) => {
    const session = await ChatSession.findOne({
      where: { id: sessionId, userId },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!session) throw httpError(404, "Chat session tidak ditemukan.");
    return session.update(
      { title, updatedAt: new Date() },
      { transaction, logging: false },
    );
  });
const deleteChatSession = async (sessionId, userId) =>
  sequelize.transaction(async (transaction) => {
    const session = await ChatSession.findOne({
      where: { id: sessionId, userId },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!session) throw httpError(404, "Chat session tidak ditemukan.");
    await ChatMessage.destroy({
      where: { chatSessionId: session.id },
      transaction,
    });
    await session.destroy({ transaction });
    return true;
  });
module.exports = {
  getSessionOrFail,
  createChatSession,
  getChatSessions,
  getChatSession,
  getChatMessages,
  getChatHistoryForAI,
  saveConversationTurn,
  updateChatSessionTitle,
  deleteChatSession,
};
