const ApiError = require("../../utils/ApiError");
const models = require("../../models");

function toAddressDto(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === "function" ? doc.toObject() : doc;
  return {
    id: String(plain._id || plain.id),
    customerId: String(plain.customerId),
    fullName: plain.fullName,
    phone: plain.phone,
    addressLine1: plain.addressLine1,
    addressLine2: plain.addressLine2 || "",
    city: plain.city,
    state: plain.state,
    postalCode: plain.postalCode,
    country: plain.country,
    label: plain.label || "Home",
    isDefault: Boolean(plain.isDefault),
    createdAt: plain.createdAt,
  };
}

function createAddressService({ mongoEnabled }) {
  const memoryAddresses = new Map();

  async function findById(addressId) {
    if (mongoEnabled) {
      if (!models.Address.db?.base?.Types?.ObjectId?.isValid(addressId)) return null;
      return models.Address.findById(addressId);
    }
    return memoryAddresses.get(String(addressId)) || null;
  }

  return {
    async listAddresses(customerId) {
      if (mongoEnabled) {
        const items = await models.Address.find({ customerId: String(customerId) }).sort({ isDefault: -1, createdAt: -1 });
        return { items: items.map(toAddressDto) };
      }
      const items = [...memoryAddresses.values()]
        .filter((a) => a.customerId === String(customerId))
        .sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
      return { items: items.map(toAddressDto) };
    },

    async getAddressForCustomer(customerId, addressId) {
      const addr = await findById(addressId);
      if (!addr) throw new ApiError(404, "Address not found", "ADDRESS_NOT_FOUND");
      if (String(addr.customerId) !== String(customerId)) {
        throw new ApiError(403, "You are not authorized to access this address", "FORBIDDEN");
      }
      return toAddressDto(addr);
    },

    async createAddress(customerId, payload) {
      const cid = String(customerId);
      if (mongoEnabled) {
        if (payload.isDefault) {
          await models.Address.updateMany({ customerId: cid }, { $set: { isDefault: false } });
        }
        const created = await models.Address.create({ ...payload, customerId: cid });
        return toAddressDto(created);
      }

      if (payload.isDefault) {
        for (const a of memoryAddresses.values()) {
          if (a.customerId === cid) a.isDefault = false;
        }
      }
      const id = `addr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const created = { id, customerId: cid, ...payload, createdAt: new Date().toISOString() };
      memoryAddresses.set(id, created);
      return toAddressDto(created);
    },

    async updateAddress(customerId, addressId, payload) {
      const addr = await findById(addressId);
      if (!addr) throw new ApiError(404, "Address not found", "ADDRESS_NOT_FOUND");
      if (String(addr.customerId) !== String(customerId)) {
        throw new ApiError(403, "You are not authorized to modify this address", "FORBIDDEN");
      }

      if (mongoEnabled) {
        if (payload.isDefault) {
          await models.Address.updateMany({ customerId: String(customerId) }, { $set: { isDefault: false } });
        }
        Object.assign(addr, payload);
        await addr.save();
        return toAddressDto(addr);
      }

      if (payload.isDefault) {
        for (const a of memoryAddresses.values()) {
          if (a.customerId === String(customerId)) a.isDefault = false;
        }
      }
      Object.assign(addr, payload);
      return toAddressDto(addr);
    },

    async deleteAddress(customerId, addressId) {
      const addr = await findById(addressId);
      if (!addr) throw new ApiError(404, "Address not found", "ADDRESS_NOT_FOUND");
      if (String(addr.customerId) !== String(customerId)) {
        throw new ApiError(403, "You are not authorized to delete this address", "FORBIDDEN");
      }
      if (mongoEnabled) {
        await addr.deleteOne();
        return { deleted: true, id: String(addr._id) };
      }
      memoryAddresses.delete(String(addr.id));
      return { deleted: true, id: String(addr.id) };
    },

    async setDefaultAddress(customerId, addressId) {
      return this.updateAddress(customerId, addressId, { isDefault: true });
    },
  };
}

module.exports = { createAddressService };
