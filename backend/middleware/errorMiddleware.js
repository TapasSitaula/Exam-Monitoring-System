import multer from "multer";

// First Middleware to handle not found
const notFound = (req, res, next) => {
  const error = new Error(`Not Found  - ${req.originalUrl}`);
  res.status(404);
  next(error);
};

// Second Middleware to handle error in our routes
// err tell express that this is custom error middleware
const errorHandler = (err, req, res, next) => {
  // change statusCode if it still 200
  const errorStatus = Number.isInteger(err.statusCode) && err.statusCode >= 400 && err.statusCode < 600
    ? err.statusCode
    : null;
  let statusCode = res.statusCode === 200 ? errorStatus || 500 : res.statusCode;
  let message = err.message;
  if (err instanceof multer.MulterError) {
    statusCode = err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    message = err.code === "LIMIT_FILE_SIZE"
      ? req.baseUrl === "/api/resources"
        ? "Resource files must be 25 MB or smaller."
        : "The uploaded file exceeds the allowed size."
      : "The file could not be uploaded.";
  } else if (message === "Choose a PNG, JPEG, or WebP image.") {
    statusCode = 400;
  }
  // handle mongoose castError

  if (err.name === "CastError" && err.kind === "ObjectId") {
    statusCode = 404;
    message = "Resource Not Found in DB ";
  }
  res.status(statusCode).json({
    message,
    stack: process.env.NODE_ENV === "production" ? null : err.stack,
  });
};

export { notFound, errorHandler };
