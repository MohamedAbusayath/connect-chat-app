function success(res, data, status = 200) {
  return res.status(status).json({ status: "success", data });
}

function error(res, status, message, code) {
  return res.status(status).json({ status: "error", message, ...(code ? { code } : {}) });
}

module.exports = { success, error };
