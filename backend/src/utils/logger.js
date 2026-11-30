function info(message) {
  console.log(message);
}

function warn(message, metadata) {
  console.warn(message, metadata || {});
}

function error(message, metadata) {
  console.error(message, metadata || {});
}

module.exports = { info, warn, error };
