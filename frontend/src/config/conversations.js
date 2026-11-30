export const CONVERSATIONS = [
  { id: 101, name: "Backend Team", participants: ["user1", "user2"], allowedUsers: ["user1", "user2"], color: "bg-indigo-500" },
  { id: 102, name: "Personal Notes", participants: ["user1"], allowedUsers: ["user1"], color: "bg-slate-500" },
  { id: 103, name: "Demo Room", participants: ["user3"], allowedUsers: ["user3"], color: "bg-violet-500" },
]

export function getConversationsForUser(userId) {
  return CONVERSATIONS.filter((conversation) => conversation.allowedUsers.includes(userId))
}
