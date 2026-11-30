const { createAuthService } = require("./auth.service");
const { createConversationService } = require("./conversation.service");
const { createMessageService } = require("./message.service");
const { createUserService } = require("./user.service");

function createServices({ mongoEnabled, demoStore }) {
  const dependencies = { mongoEnabled, demoStore };
  const users = createUserService(dependencies);
  const auth = createAuthService({ ...dependencies, userService: users });
  const conversations = createConversationService(dependencies);
  const messages = createMessageService({ ...dependencies, conversationService: conversations });
  return { auth, users, conversations, messages };
}

module.exports = { createServices };
