import { createHash } from "node:crypto";
import type { Request } from "express";
import { ENV } from "./_core/env";

export function getRequestIp(req: Request) {
  const forwarded = req.headers?.["x-forwarded-for"];
  const value = Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(",")[0];
  return (value || req.ip || req.socket?.remoteAddress || "unknown").trim();
}

export function hashCommunityIp(ip: string) {
  return createHash("sha256").update(`${ENV.cookieSecret}:${ip}`).digest("hex");
}
