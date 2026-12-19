import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";

export function parseBody<T>(schema: ZodType<T>, req: Request, res: Response): T | null {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    res.status(400).json({ error: issue?.message || "Invalid request payload." });
    return null;
  }
  return parsed.data;
}

export function parseQuery<T>(schema: ZodType<T>, req: Request, res: Response): T | null {
  const parsed = schema.safeParse(req.query);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    res.status(400).json({ error: issue?.message || "Invalid query parameters." });
    return null;
  }
  return parsed.data;
}

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: "Not found." });
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  console.error("[api error]", err);
  if (res.headersSent) return;
  res.status(500).json({ error: "Internal server error." });
}
