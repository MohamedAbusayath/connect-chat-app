const mongoose = require("mongoose");
const models = require("../../models");
const ApiError = require("../../utils/ApiError");

function createMessageService({ mongoEnabled, demoStore, conversationService }) {
  function toDto(message) {
    return {
      id: String(message._id),
      conversationId: String(message.conversationId),
      senderId: String(message.senderId),
      message: message.content,
      content: message.content,
      createdAt: message.createdAt,
      clientMessageId: message.clientMessageId,
    };
  }

  async function list(userId, conversationId, query) {
    if (!mongoEnabled) {
      const conversation = await conversationService.findAccessible(userId, conversationId);
      if (!conversation) throw new ApiError(403, "You cannot access this conversation");
      const limit = Math.min(Math.max(Number(query.limit) || 50, 1), 100);
      return demoStore.getMessages(conversationId, Number(query.after || 0), limit);
    }
    const conversation = await models.Conversation.findOne({ _id: conversationId, participants: userId });
    if (!conversation) throw new ApiError(403, "You cannot access this conversation");
    const filter = { conversationId: conversation._id, deletedAt: null };
    const limit = Math.min(Math.max(Number(query.limit) || 50, 1), 100);
    let sort = { createdAt: -1, _id: -1 };
    if (query.after && query.after !== "0") {
      if (!mongoose.isValidObjectId(query.after)) throw new ApiError(400, "Invalid message cursor");
      const cursor = await models.Message.findOne({ _id: query.after, conversationId: conversation._id }).select("createdAt");
      if (!cursor) return [];
      filter.$or = [
        { createdAt: { $gt: cursor.createdAt } },
        { createdAt: cursor.createdAt, _id: { $gt: cursor._id } },
      ];
      sort = { createdAt: 1, _id: 1 };
    } else if (query.cursor) {
      if (!mongoose.isValidObjectId(query.cursor)) throw new ApiError(400, "Invalid message cursor");
      const cursor = await models.Message.findOne({ _id: query.cursor, conversationId: conversation._id }).select("createdAt");
      if (!cursor) return [];
      filter.$or = [
        { createdAt: { $lt: cursor.createdAt } },
        { createdAt: cursor.createdAt, _id: { $lt: cursor._id } },
      ];
    }
    const messages = await models.Message.find(filter).sort(sort).limit(limit);
    if (sort.createdAt === -1) messages.reverse();
    return messages.map(toDto);
  }

  async function createRest(userId, conversationId, input) {
    const conversation = await conversationService.findAccessible(userId, conversationId);
    if (!conversation) throw new ApiError(403, "You cannot access this conversation");
    const content = input.content || input.message;
    if (!mongoEnabled) {
      return {
        message: demoStore.addMessage(conversationId, userId, content, input.clientMessageId),
        status: 201,
      };
    }
    if (input.clientMessageId) {
      const existing = await models.Message.findOne({
        conversationId: conversation._id,
        senderId: userId,
        clientMessageId: input.clientMessageId,
      });
      if (existing) return { message: toDto(existing), status: 200 };
    }
    try {
      const message = await models.Message.create({
        conversationId: conversation._id,
        senderId: userId,
        content,
        clientMessageId: input.clientMessageId,
      });
      conversation.lastMessage = { content, senderId: userId, createdAt: message.createdAt };
      conversation.lastActivityAt = message.createdAt;
      await conversation.save();
      return { message: toDto(message), status: 201 };
    } catch (err) {
      if (err?.code === 11000 && input.clientMessageId) {
        const existing = await models.Message.findOne({
          conversationId: conversation._id,
          senderId: userId,
          clientMessageId: input.clientMessageId,
        });
        if (existing) return { message: toDto(existing), status: 200 };
      }
      throw err;
    }
  }

  async function createFromSocket(userId, conversationId, content, clientMessageId) {
    const conversation = await conversationService.findAccessible(userId, conversationId);
    if (!conversation) throw new ApiError(403, "Not allowed to send messages", "FORBIDDEN");
    if (!mongoEnabled) {
      const existing = clientMessageId
        ? (demoStore.messages.get(String(conversationId)) || []).find((message) =>
          message.senderId === userId && message.clientMessageId === clientMessageId)
        : null;
      if (existing) return { message: existing, duplicate: true };
      const message = demoStore.addMessage(conversationId, userId, content, clientMessageId);
      message.senderId = userId;
      return { message, duplicate: false };
    }
    const existing = clientMessageId
      ? await models.Message.findOne({ conversationId, senderId: userId, clientMessageId })
      : null;
    if (existing) return { message: toDto(existing), duplicate: true };
    let saved;
    try {
      saved = await models.Message.create({ conversationId, senderId: userId, content, clientMessageId });
    } catch (err) {
      if (err?.code !== 11000 || !clientMessageId) throw err;
      const duplicate = await models.Message.findOne({ conversationId, senderId: userId, clientMessageId });
      if (!duplicate) throw err;
      return { message: toDto(duplicate), duplicate: true };
    }
    conversation.lastMessage = { content: saved.content, senderId: userId, createdAt: saved.createdAt };
    conversation.lastActivityAt = saved.createdAt;
    await conversation.save();
    return { message: toDto(saved), duplicate: false };
  }

  return { list, createRest, createFromSocket };
}

module.exports = { createMessageService };
