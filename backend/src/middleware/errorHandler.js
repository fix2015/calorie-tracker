const { notifyError } = require('../services/telegram');

function errorHandler(err, req, res, _next) {
  console.error(err.stack || err.message);
  if (err.name !== 'ZodError' && !(err.status && err.status < 500)) {
    notifyError(`${req.method} ${req.baseUrl || ''}${req.route ? req.route.path : req.path}`, err);
  }

  if (err.name === 'ZodError') {
    return res.status(400).json({ error: 'Validation error', details: err.errors });
  }

  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
  });
}

module.exports = { errorHandler };
