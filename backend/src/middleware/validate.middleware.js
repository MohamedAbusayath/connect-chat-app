const ApiResponse = require("../utils/ApiResponse");

function validate(schema, source = "body", message) {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      return ApiResponse.error(res, 400, message || result.error.issues[0].message);
    }
    req.validated = req.validated || {};
    req.validated[source] = result.data;
    next();
  };
}

module.exports = { validate };
