const mongoose = require("mongoose");
const models = require("../models");
const { config } = require("./env");

async function initializeIndexes() {
  const collections = await mongoose.connection.db.listCollections({}, { nameOnly: true }).toArray();
  const names = new Set(collections.map((collection) => collection.name));

  if (names.has(models.RefreshSession.collection.name)) {
    const indexes = await models.RefreshSession.collection.indexes();
    const oldSessionIndex = indexes.find((index) => index.name === "sessionId_1" && !index.unique);
    if (oldSessionIndex) await models.RefreshSession.collection.dropIndex(oldSessionIndex.name);
  }
  if (names.has(models.Message.collection.name)) {
    const indexes = await models.Message.collection.indexes();
    const oldIdempotencyIndex = indexes.find((index) =>
      index.name === "conversationId_1_clientMessageId_1" && index.unique);
    if (oldIdempotencyIndex) await models.Message.collection.dropIndex(oldIdempotencyIndex.name);
  }
  await Promise.all(Object.values(models).map((model) => model.createIndexes()));
}

async function connectDatabase() {
  if (!config.mongoUri) throw new Error("MONGODB_URI is required to connect to MongoDB");
  await mongoose.connect(config.mongoUri, {
    serverSelectionTimeoutMS: config.mongoServerSelectionTimeoutMs,
  });
  await initializeIndexes();
  return mongoose.connection;
}

module.exports = { connectDatabase, initializeIndexes, mongoose };
