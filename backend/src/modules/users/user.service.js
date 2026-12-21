const models = require("../../models");
const ApiError = require("../../utils/ApiError");

function createUserService({ mongoEnabled, demoStore }) {
  function publicUser(user) {
    if (!user) return null;
    if (mongoEnabled) {
      return {
        id: String(user._id),
        name: user.name,
        email: user.email,
        about: user.about || "",
        profilePicture: user.profilePicture || "",
        lastSeen: user.lastSeen,
      };
    }
    return demoStore.publicUser(user);
  }

  async function findById(id) {
    return mongoEnabled ? models.User.findById(id) : demoStore.findById(id);
  }

  async function updateProfile(userId, updates) {
    if (mongoEnabled) {
      try {
        const user = await models.User.findByIdAndUpdate(userId, updates, {
          returnDocument: "after",
          runValidators: true,
        });
        if (!user) throw new ApiError(404, "User not found");
        return publicUser(user);
      } catch (error) {
        if (error?.code === 11000 && error?.keyPattern?.username) {
          throw new ApiError(409, "Username is already taken", "USERNAME_TAKEN");
        }
        throw error;
      }
    }
    const user = demoStore.findById(userId);
    if (!user) throw new ApiError(404, "User not found");
    Object.assign(user, updates);
    return publicUser(user);
  }

  async function search(query, excludeId) {
    if (!mongoEnabled) return demoStore.searchUsers(query, excludeId);
    const normalized = String(query || "").trim().slice(0, 100);
    const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const filter = normalized
      ? { $or: [
        { name: { $regex: escaped, $options: "i" } },
        { email: { $regex: escaped, $options: "i" } },
      ] }
      : {};
    const users = await models.User.find(filter).limit(50).select("name email about profilePicture lastSeen");
    return users.filter((user) => String(user._id) !== excludeId).map(publicUser);
  }

  async function getById(userId) {
    const user = await findById(userId);
    if (!user) throw new ApiError(404, "User not found");
    return publicUser(user);
  }

  async function markLastSeen(userId) {
    if (mongoEnabled) {
      await models.User.findByIdAndUpdate(userId, { lastSeen: new Date() });
    } else {
      const user = demoStore.findById(userId);
      if (user) user.lastSeen = new Date();
    }
  }

  return { publicUser, findById, updateProfile, search, getById, markLastSeen };
}

module.exports = { createUserService };
