const mongoose = require("mongoose");
const models = require("../../models");
const ApiError = require("../../utils/ApiError");

function createConversationService({ mongoEnabled, demoStore }) {
  async function listForUser(userId) {
    if (!mongoEnabled) return demoStore.listConversations(userId);
    return models.Conversation.find({ participants: userId })
      .populate("participants", "name email about profilePicture lastSeen")
      .sort({ lastActivityAt: -1 })
      .limit(100);
  }

  async function createForUser(userId, input) {
    if (!mongoEnabled) {
      if (input.type === "group") {
        return demoStore.createGroup(userId, input.name || "New group", input.participantIds || []);
      }
      const otherId = input.userId || input.participantIds?.[0];
      if (!otherId || !demoStore.findById(otherId)) throw new ApiError(404, "User not found");
      return demoStore.createDirectConversation(userId, otherId);
    }

    if (input.type === "group") {
      const ids = [...new Set([userId, ...(input.participantIds || [])])];
      if (ids.some((id) => !mongoose.isValidObjectId(id))) throw new ApiError(400, "Invalid participant ID");
      const found = await models.User.countDocuments({ _id: { $in: ids } });
      if (found !== ids.length) throw new ApiError(404, "One or more participants were not found");
      return models.Conversation.create({
        type: "group",
        participants: ids,
        createdBy: userId,
        admins: [userId],
        groupName: input.name,
      });
    }

    const otherId = input.userId || input.participantIds?.[0];
    if (!otherId) throw new ApiError(400, "Participant is required");
    if (!mongoose.isValidObjectId(otherId)) throw new ApiError(400, "Invalid participant ID");
    if (String(otherId) === userId) throw new ApiError(400, "Cannot start a conversation with yourself");
    if (!await models.User.exists({ _id: otherId })) throw new ApiError(404, "User not found");

    const directKey = [userId, String(otherId)].sort().join(":");
    let conversation = await models.Conversation.findOne({ directKey });
    if (!conversation) {
      const legacy = await models.Conversation.findOne({
        type: "direct",
        directKey: { $exists: false },
        participants: { $all: [userId, otherId], $size: 2 },
      });
      if (legacy) {
        conversation = await models.Conversation.findOneAndUpdate(
          { _id: legacy._id, directKey: { $exists: false } },
          { $set: { directKey } },
          { returnDocument: "after" }
        ) || await models.Conversation.findOne({ directKey });
      }
    }
    if (!conversation) {
      try {
        conversation = await models.Conversation.findOneAndUpdate(
          { directKey },
          {
            $setOnInsert: {
              type: "direct",
              directKey,
              participants: [userId, otherId],
              createdBy: userId,
            },
          },
          { upsert: true, returnDocument: "after", runValidators: true }
        );
      } catch (err) {
        if (err?.code !== 11000) throw err;
        conversation = await models.Conversation.findOne({ directKey });
        if (!conversation) throw err;
      }
    }
    return conversation;
  }

  async function findAccessible(userId, conversationId) {
    if (!mongoEnabled) return demoStore.getConversation(conversationId, userId);
    if (!mongoose.isValidObjectId(conversationId)) return null;
    return models.Conversation.findOne({ _id: conversationId, participants: userId });
  }

  async function canAccess(userId, conversationId) {
    return Boolean(await findAccessible(userId, conversationId));
  }

  return { listForUser, createForUser, findAccessible, canAccess };
}

module.exports = { createConversationService };
