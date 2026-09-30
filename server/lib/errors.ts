import type { ContentfulStatusCode } from 'hono/utils/http-status';

/** Operational error that is safe to show to the client. */
export class AppError extends Error {
  constructor(
    public readonly status: ContentfulStatusCode,
    public readonly code: string,
    message: string,
    public readonly details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const Errors = {
  badRequest: (message = 'Bad request.', code = 'BAD_REQUEST') => new AppError(400, code, message),
  validation: (
    details: Record<string, string[]>,
    message = 'Please check the highlighted fields.',
  ) => new AppError(422, 'VALIDATION_ERROR', message, details),
  unauthorized: (message = 'Please sign in to continue.', code = 'UNAUTHORIZED') =>
    new AppError(401, code, message),
  forbidden: (message = 'You do not have permission to do that.', code = 'FORBIDDEN') =>
    new AppError(403, code, message),
  notFound: (resource = 'Resource', code?: string) =>
    new AppError(
      404,
      code ?? `${resource.toUpperCase().replace(/\s+/g, '_')}_NOT_FOUND`,
      `${resource} not found.`,
    ),
  conflict: (message: string, code = 'CONFLICT') => new AppError(409, code, message),
  tooManyRequests: (message = 'Too many requests. Please try again shortly.') =>
    new AppError(429, 'RATE_LIMITED', message),
  unavailable: (message: string, code = 'SERVICE_UNAVAILABLE') => new AppError(503, code, message),
};
