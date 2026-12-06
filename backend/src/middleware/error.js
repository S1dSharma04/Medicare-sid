export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function notFound(req, res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

function fromPrisma(err) {
  if (err.code === 'P2002') return new ApiError(409, 'A record with these details already exists');
  if (err.code === 'P2025') return new ApiError(404, 'Record not found');
  if (err.code === 'P2003') return new ApiError(400, 'Referenced record does not exist');
  return null;
}

function fromBodyParser(err) {
  if (err.type === 'entity.too.large') return new ApiError(413, `Upload is too large (limit ${Math.round(err.limit / 1024 / 1024)} MB)`);
  return null;
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const known = err instanceof ApiError ? err : (fromPrisma(err) ?? fromBodyParser(err));
  const status = known?.status || err.status || 500;
  if (status === 500) console.error(err);

  const body = {
    message: status === 500 ? 'Something went wrong' : (known?.message || err.message),
    status,
    timestamp: new Date().toISOString(),
  };
  if (known?.details) body.errors = known.details;

  res.status(status).json(body);
}
