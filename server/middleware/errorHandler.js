// middleware/errorHandler.js

/**
 * Centralized error handling middleware.
 * Express identifies this as an error handler because it has 4 parameters (err, req, res, next).
 * All unhandled errors bubble up here via next(err).
 */
function errorHandler(err, req, res, next) {
  res.status(err.status || 500).json({
    success: false,
    error: err.message || "Internal server error",
  });
}

/**
 * 404 handler — catches any route not matched by the router.
 */
function notFound(req, res) {
  res.status(404).json({
    success: false,
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

module.exports = { errorHandler, notFound };
