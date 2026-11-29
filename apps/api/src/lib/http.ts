import type { Response } from 'express';
import type { ZodError, ZodType } from 'zod';

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export const notFound = (what = 'Not found') => new HttpError(404, what);
export const forbidden = (msg = 'Not allowed') => new HttpError(403, msg);

export function parseOr400<T>(schema: ZodType<T>, data: unknown, res: Response): T | null {
  const r = schema.safeParse(data);
  if (r.success) return r.data;
  const issues = (r.error as ZodError).issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
  res.status(400).json({ error: issues[0]?.message ?? 'Invalid request', issues });
  return null;
}
