/** Funnel/event log for the admin dashboard (spec §3). No investor PII here. */
export type EventType =
  | "upload_started"
  | "extraction_ok"
  | "extraction_failed"
  | "review_completed"
  | "signed"
  | "generated"
  | "downloaded";

export async function logEvent(
  db: D1Database,
  orderId: string | null,
  type: EventType,
  detail?: Record<string, unknown>,
  apiCostUsd?: number,
): Promise<void> {
  await db
    .prepare("INSERT INTO events (order_id, at, type, detail, api_cost_usd) VALUES (?, ?, ?, ?, ?)")
    .bind(orderId, new Date().toISOString(), type, detail ? JSON.stringify(detail) : null, apiCostUsd ?? null)
    .run();
}
