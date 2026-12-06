import { Router, type IRouter } from "express";
import { HealthCheckResponse } from "@workspace/api-zod";
import { db } from "@workspace/db";
import { sql } from "drizzle-orm";

const router: IRouter = Router();

/** Liveness: the process answers. Says nothing about the database. */
router.get("/healthz", (_req, res) => {
  const data = HealthCheckResponse.parse({
    status: "ok",
    timestamp: new Date().toISOString(),
  });
  res.json(data);
});

/**
 * Readiness: the database answers too. /healthz kept saying « ok » while
 * PostgreSQL was stopped (6 December 2026), so a load balancer or monitor
 * relying on it would have kept sending traffic to a server unable to serve.
 * No detail of the failure is returned (no host, no driver message).
 */
const READY_TIMEOUT_MS = 3000;
router.get("/readyz", async (_req, res) => {
  const started = Date.now();
  try {
    await Promise.race([
      db.execute(sql`select 1`),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), READY_TIMEOUT_MS)),
    ]);
    res.json({ status: "ok", database: "ok", latencyMs: Date.now() - started, timestamp: new Date().toISOString() });
  } catch {
    res.status(503).json({ status: "unavailable", database: "unavailable", timestamp: new Date().toISOString() });
  }
});

export default router;
