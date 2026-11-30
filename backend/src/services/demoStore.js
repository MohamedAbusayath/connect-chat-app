const bcrypt = require("bcrypt");
const crypto = require("crypto");

class DemoStore {
  constructor() {
    this.users = new Map();
    this.conversations = new Map();
    this.messages = new Map();
    this.sessions = new Map();
    this.nextConversationId = 101;
    this.nextMessageId = 1;
  }

  async seed() {
    for (const [email, name] of [
      ["user1@example.com", "Alex Morgan"],
      ["user2@example.com", "Taylor Kim"],
      ["user3@example.com", "Sam Rivera"],
    ]) {
      if (!this.users.has(email)) {
        this.users.set(email, {
          id: crypto.randomUUID(),
          email,
          name,
          username: email.split("@")[0],
          passwordHash: await bcrypt.hash("password123", 10),
          about: "Available",
          profilePicture: "",
          lastSeen: new Date(),
        });
      }
    }
    const users = [...this.users.values()];
    for (let i = 0; i < users.length; i++) {
      for (let j = i + 1; j < users.length; j++) {
        const id = this.nextConversationId++;
        this.conversations.set(String(id), {
          id: String(id),
          type: "direct",
          participantIds: [users[i].id, users[j].id],
          createdBy: users[i].id,
          name: users[j].name,
          lastActivityAt: new Date(),
        });
      }
    }
  }

  publicUser(user) {
    return user && { id: user.id, name: user.name, email: user.email, username: user.username, about: user.about, profilePicture: user.profilePicture, lastSeen: user.lastSeen };
  }

  findByEmail(email) {
    let normalized = String(email || "").trim().toLowerCase();
    if (/^user[123]$/.test(normalized)) normalized = `${normalized}@example.com`;
    return this.users.get(normalized);
  }

  findById(id) {
    return [...this.users.values()].find((user) => user.id === id);
  }

  searchUsers(query, excludeId) {
    const needle = String(query || "").trim().toLowerCase();
    return [...this.users.values()].filter((user) =>
      user.id !== excludeId &&
      (!needle || user.name.toLowerCase().includes(needle) || user.email.toLowerCase().includes(needle))
    ).map((user) => this.publicUser(user));
  }

  listConversations(userId) {
    return [...this.conversations.values()]
      .filter((conversation) => conversation.participantIds.includes(userId))
      .map((conversation) => ({
        ...conversation,
        name: conversation.type === "direct"
          ? this.publicUser(this.findById(conversation.participantIds.find((id) => id !== userId)))?.name || conversation.name
          : conversation.name,
      }))
      .sort((a, b) => new Date(b.lastActivityAt) - new Date(a.lastActivityAt));
  }

  getConversation(id, userId) {
    const conversation = this.conversations.get(String(id));
    return conversation?.participantIds.includes(userId) ? conversation : null;
  }

  findDirectConversation(firstId, secondId) {
    return [...this.conversations.values()].find((conversation) =>
      conversation.type === "direct" &&
      conversation.participantIds.includes(firstId) &&
      conversation.participantIds.includes(secondId));
  }

  createDirectConversation(firstId, secondId) {
    const existing = this.findDirectConversation(firstId, secondId);
    if (existing) return existing;
    const id = String(this.nextConversationId++);
    const other = this.findById(secondId);
    const conversation = {
      id,
      type: "direct",
      participantIds: [firstId, secondId],
      createdBy: firstId,
      name: other?.name || "Conversation",
      lastActivityAt: new Date(),
    };
    this.conversations.set(id, conversation);
    return conversation;
  }

  createGroup(userId, name, participantIds) {
    const id = String(this.nextConversationId++);
    const participants = [...new Set([userId, ...participantIds])];
    const conversation = {
      id,
      type: "group",
      participantIds: participants,
      createdBy: userId,
      admins: [userId],
      name,
      groupName: name,
      lastActivityAt: new Date(),
    };
    this.conversations.set(id, conversation);
    return conversation;
  }

  getMessages(conversationId, afterId, limit) {
    const messages = this.messages.get(String(conversationId)) || [];
    const after = afterId ? Number(afterId) : 0;
    return messages.filter((message) => message.id > after).slice(-limit);
  }

  addMessage(conversationId, senderId, content, clientMessageId) {
    const messages = this.messages.get(String(conversationId)) || [];
    if (clientMessageId) {
      const duplicate = messages.find((message) => message.clientMessageId === clientMessageId);
      if (duplicate) return duplicate;
    }
    const message = {
      id: this.nextMessageId++,
      conversationId: String(conversationId),
      senderId,
      message: content,
      content,
      clientMessageId: clientMessageId || null,
      createdAt: new Date().toISOString(),
    };
    messages.push(message);
    this.messages.set(String(conversationId), messages);
    const conversation = this.conversations.get(String(conversationId));
    if (conversation) conversation.lastActivityAt = new Date(message.createdAt);
    return message;
  }
}

module.exports = { DemoStore };
