const { askAdvisor } = require("../services/aiAdvisor.service");
const S = require("../services/chat.service");
const { askBody, titleBody, id } = require("../utils/advisorPolicy");
const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (e) {
    next(e);
  }
};
const send = (res, data, status = 200, message) =>
  res
    .status(status)
    .json({
      success: true,
      ...(message ? { message } : {}),
      ...(data === undefined ? {} : { data }),
    });
const ask = handle(async (req, res) =>
  send(
    res,
    await askAdvisor({
      ...askBody(req.body),
      userId: req.user.id,
      role: req.user.role,
    }),
    200,
    "AI CRM Advisor berhasil memberikan respons.",
  ),
);
const createSession = handle(async (req, res) =>
  send(
    res,
    {
      session: await S.createChatSession({
        userId: req.user.id,
        title: titleBody(req.body || {}, true),
      }),
    },
    201,
    "Chat session berhasil dibuat.",
  ),
);
const getSessions = handle(async (req, res) =>
  send(res, await S.getChatSessions(req.user.id, req.query)),
);
const getSession = handle(async (req, res) =>
  send(res, {
    session: await S.getChatSession(id(req.params.id), req.user.id),
  }),
);
const getMessages = handle(async (req, res) =>
  send(
    res,
    await S.getChatMessages({
      sessionId: id(req.params.id),
      userId: req.user.id,
      page: req.query.page,
      limit: req.query.limit,
    }),
  ),
);
const updateSession = handle(async (req, res) =>
  send(
    res,
    {
      session: await S.updateChatSessionTitle({
        sessionId: id(req.params.id),
        userId: req.user.id,
        title: titleBody(req.body),
      }),
    },
    200,
    "Judul chat berhasil diperbarui.",
  ),
);
const deleteSession = handle(async (req, res) => {
  await S.deleteChatSession(id(req.params.id), req.user.id);
  send(res, undefined, 200, "Chat session berhasil dihapus.");
});
module.exports = {
  ask,
  createSession,
  getSessions,
  getSession,
  getMessages,
  updateSession,
  deleteSession,
};
