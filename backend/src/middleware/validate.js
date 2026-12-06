import { ApiError } from './error.js';

// validate({ body, query, params }) with zod schemas; parsed values replace the raw ones
export const validate = (schemas) => (req, res, next) => {
  const errors = {};
  for (const part of ['params', 'query', 'body']) {
    if (!schemas[part]) continue;
    const result = schemas[part].safeParse(req[part] ?? {});
    if (!result.success) {
      for (const issue of result.error.issues) {
        const key = issue.path.join('.') || part;
        errors[key] ??= issue.message;
      }
      continue;
    }
    // req.query is a getter in Express 5, so shadow it instead of assigning
    Object.defineProperty(req, part, { value: result.data, writable: true, enumerable: true });
  }

  if (Object.keys(errors).length) {
    return next(new ApiError(400, Object.values(errors)[0], errors));
  }
  next();
};
