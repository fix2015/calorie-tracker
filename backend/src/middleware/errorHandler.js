const { notifyError } = require('../services/telegram');

const CLIENT_ERRORS = { LIMIT_FILE_SIZE: [413, 'File is too large'] };

function errorHandler(err, req, res, _next) {
  // multer rejections are the client's mistake, not a server error
  if (err.name === 'MulterError' && !err.status) {
    const [status, message] = CLIENT_ERRORS[err.code] || [400, err.message];
    return res.status(status).json({ error: message });
  }
  console.error(err.stack || err.message);
  if (err.name !== 'ZodError' && !(err.status && err.status < 500)) {
    notifyError(`${req.method} ${req.baseUrl || ''}${req.route ? req.route.path : req.path}`, err);
  }

  if (err.name === 'ZodError') {
    return res.status(400).json({ error: 'Validation error', details: err.errors });
  }

  // Unexpected errors can carry database details, so only deliberate ones (with a status) show their message
  res.status(err.status || 500).json({
    error: (err.status && err.message) || 'Something went wrong. Please try again.',
  });
}

module.exports = { errorHandler };
