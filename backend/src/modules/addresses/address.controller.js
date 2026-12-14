const ApiResponse = require("../../utils/ApiResponse");

function createAddressController(addressService) {
  return {
    async list(req, res, next) {
      try {
        const result = await addressService.listAddresses(req.user.userId);
        return ApiResponse.success(res, result);
      } catch (error) {
        return next(error);
      }
    },

    async create(req, res, next) {
      try {
        const address = await addressService.createAddress(req.user.userId, req.validated.body);
        return ApiResponse.success(res, { address }, 201);
      } catch (error) {
        return next(error);
      }
    },

    async update(req, res, next) {
      try {
        const address = await addressService.updateAddress(req.user.userId, req.params.addressId, req.validated.body);
        return ApiResponse.success(res, { address });
      } catch (error) {
        return next(error);
      }
    },

    async remove(req, res, next) {
      try {
        const result = await addressService.deleteAddress(req.user.userId, req.params.addressId);
        return ApiResponse.success(res, result);
      } catch (error) {
        return next(error);
      }
    },

    async setDefault(req, res, next) {
      try {
        const address = await addressService.setDefaultAddress(req.user.userId, req.params.addressId);
        return ApiResponse.success(res, { address });
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createAddressController };
