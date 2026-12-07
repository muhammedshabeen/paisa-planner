import { NextResponse } from "next/server";
import { currentUserId } from "../../../lib/auth";
import { ensureTables, sql } from "../../../lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 300 * 1024;

// The user id always comes from the signed login cookie, never from the request,
// so each person can only read and write their own planner.
export async function GET() {
  const uid = await currentUserId();
  if (!uid) return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  try {
    await ensureTables();
    const rows = await sql()`SELECT data FROM user_state WHERE user_id = ${uid}`;
    return NextResponse.json({ data: rows[0]?.data ?? null });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Could not reach the database" }, { status: 500 });
  }
}

export async function PUT(request) {
  const uid = await currentUserId();
  if (!uid) return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  const text = await request.text();
  if (text.length > MAX_BYTES) return NextResponse.json({ error: "Too much data" }, { status: 413 });
  let body;
  try { body = JSON.parse(text); } catch { return NextResponse.json({ error: "Bad data" }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body) || typeof body.months !== "object" || body.months === null) {
    return NextResponse.json({ error: "Bad data" }, { status: 400 });
  }
  try {
    await ensureTables();
    const rows = await sql()`INSERT INTO user_state (user_id, data, updated_at)
      SELECT id, ${JSON.stringify(body)}::jsonb, now() FROM users WHERE id = ${uid}
      ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()
      RETURNING user_id`;
    if (!rows.length) return NextResponse.json({ error: "Not logged in" }, { status: 401 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Could not save" }, { status: 500 });
  }
}
