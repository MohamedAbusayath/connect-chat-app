const { createAuthService } = require("../modules/auth/auth.service");
const { createConversationService } = require("../modules/conversations/conversation.service");
const { createMessageService } = require("../modules/messages/message.service");
const { createUserService } = require("../modules/users/user.service");

function createServices({ mongoEnabled, demoStore }) {
  const dependencies = { mongoEnabled, demoStore };
  const users = createUserService(dependencies);
  const auth = createAuthService({ ...dependencies, userService: users });
  const conversations = createConversationService(dependencies);
  const messages = createMessageService({ ...dependencies, conversationService: conversations });
  return { auth, users, conversations, messages };
}

module.exports = { createServices };
