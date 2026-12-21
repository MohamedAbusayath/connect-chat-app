const { z } = require("zod");

const login = z.object({
  email: z.string().trim().email().optional(),
  userId: z.string().optional(),
  password: z.string().min(1),
});

const register = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(128),
});

const updateProfile = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  displayName: z.string().trim().min(2, "Display name must be at least 2 characters").max(80).optional(),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Username must be at least 3 characters")
    .max(40, "Username must be at most 40 characters")
    .regex(/^[a-z0-9_]+$/, "Username may only contain lowercase letters, numbers, and underscores")
    .optional(),
  about: z.string().trim().max(160).optional(),
  profilePicture: z.string().trim().max(2048).optional(),
  profileImage: z
    .string()
    .trim()
    .max(2048)
    .refine((v) => v === "" || /^https?:\/\/.+/i.test(v), "Profile image must use http:// or https://")
    .optional(),
});

const createConversation = z.object({
  userId: z.string().optional(),
  participantIds: z.array(z.string()).optional(),
  type: z.enum(["direct", "group"]).optional(),
  name: z.string().trim().min(2).max(80).optional(),
});

const createMessage = z.object({
  content: z.string().trim().min(1).max(1000).optional(),
  message: z.string().trim().min(1).max(1000).optional(),
  clientMessageId: z.string().trim().min(1).max(100).optional(),
}).refine((value) => Boolean(value.content || value.message), "Message cannot be empty");

const socketMessage = z.object({
  conversationId: z.union([z.string(), z.number()]),
  message: z.string().trim().min(1).max(1000),
  clientMessageId: z.string().trim().min(1).max(100).optional(),
});

module.exports = { login, register, updateProfile, createConversation, createMessage, socketMessage };
