import { NextResponse } from "next/server";
import { currentUserId } from "../../../lib/auth";
import { ensureTables, sql } from "../../../lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Every query is limited to the logged-in user's id from the signed cookie.

// GET: everyone you deal with, their totals, and their entries (newest first).
export async function GET() {
  const uid = await currentUserId();
  if (!uid) return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  try {
    await ensureTables();
    const q = sql();
    const people = await q`SELECT id, name FROM contacts WHERE user_id = ${uid}`;
    const moves = await q`SELECT id, contact_id, direction, amount::float8 AS amount, title, to_char(happened_on, 'YYYY-MM-DD') AS date
      FROM money_moves WHERE user_id = ${uid} ORDER BY happened_on DESC, id DESC`;
    const byId = new Map(people.map((p) => [p.id, { id: p.id, name: p.name, gave: 0, got: 0, last: "", moves: [] }]));
    for (const m of moves) {
      const p = byId.get(m.contact_id);
      if (!p) continue;
      p[m.direction] += m.amount;
      if (!p.last) p.last = m.date;
      p.moves.push({ id: m.id, direction: m.direction, amount: m.amount, title: m.title, date: m.date });
    }
    const list = [...byId.values()].sort((a, b) => (b.last || "").localeCompare(a.last || "") || a.name.localeCompare(b.name));
    return NextResponse.json({ people: list });
  } catch (e) {
    console.error("people GET failed:", e);
    return NextResponse.json({ error: "Could not load. Check your connection and try again." }, { status: 500 });
  }
}

// DELETE ?id=: remove a person and all their entries.
export async function DELETE(request) {
  const uid = await currentUserId();
  if (!uid) return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Bad id" }, { status: 400 });
  try {
    await ensureTables();
    const rows = await sql()`DELETE FROM contacts WHERE id = ${id} AND user_id = ${uid} RETURNING id`;
    if (!rows.length) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("people DELETE failed:", e);
    return NextResponse.json({ error: "Could not delete. Try again." }, { status: 500 });
  }
}
