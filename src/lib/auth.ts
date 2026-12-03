import "server-only";
import { timingSafeEqual } from "node:crypto";

/** Comprueba `Authorization: Bearer $CRON_SECRET` (cron de Vercel y puente de casa). */
export function isCronAuthorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}
