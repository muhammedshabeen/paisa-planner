import { NextResponse } from "next/server";
import { currentUserId } from "../../../../lib/auth";
import { ensureTables, sql } from "../../../../lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_PEOPLE = 500;
const MAX_MOVES = 5000;

function cleanDate(v) {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(v + "T00:00:00Z");
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) return null;
  const now = Date.now();
  if (d.getTime() > now + 2 * 86400000 || d.getTime() < now - 10 * 365 * 86400000) return null;
  return v;
}

// POST: add one entry. The person is found by name (any case) or created.
export async function POST(request) {
  const uid = await currentUserId();
  if (!uid) return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  let b = {};
  try { b = await request.json(); } catch {}
  const name = typeof b.name === "string" ? b.name.trim().replace(/\s+/g, " ") : "";
  const title = typeof b.title === "string" ? b.title.trim() : "";
  const amount = Math.round(Number(b.amount) * 100) / 100;
  const direction = b.direction === "got" ? "got" : b.direction === "gave" ? "gave" : null;
  const date = cleanDate(b.date);

  if (!direction) return NextResponse.json({ error: "Choose I gave or I got." }, { status: 400 });
  if (!name || name.length > 40) return NextResponse.json({ error: "Enter the person's name (up to 40 characters)." }, { status: 400 });
  if (!title || title.length > 60) return NextResponse.json({ error: "Enter what it was for (up to 60 characters)." }, { status: 400 });
  if (!(amount > 0) || amount > 1e9) return NextResponse.json({ error: "Enter an amount above zero." }, { status: 400 });
  if (!date) return NextResponse.json({ error: "Pick a valid date." }, { status: 400 });

  try {
    await ensureTables();
    const q = sql();
    const [{ moves }] = await q`SELECT count(*)::int AS moves FROM money_moves WHERE user_id = ${uid}`;
    if (moves >= MAX_MOVES) return NextResponse.json({ error: "You have reached the limit of entries." }, { status: 400 });

    let [person] = await q`SELECT id FROM contacts WHERE user_id = ${uid} AND lower(name) = lower(${name})`;
    if (!person) {
      const [{ people }] = await q`SELECT count(*)::int AS people FROM contacts WHERE user_id = ${uid}`;
      if (people >= MAX_PEOPLE) return NextResponse.json({ error: "You have reached the limit of people." }, { status: 400 });
      [person] = await q`INSERT INTO contacts (user_id, name) VALUES (${uid}, ${name})
        ON CONFLICT (user_id, lower(name)) DO UPDATE SET name = contacts.name RETURNING id`;
    }
    const [row] = await q`INSERT INTO money_moves (user_id, contact_id, direction, amount, title, happened_on)
      VALUES (${uid}, ${person.id}, ${direction}, ${amount}, ${title}, ${date}) RETURNING id`;
    return NextResponse.json({ ok: true, id: row.id, contactId: person.id });
  } catch (e) {
    console.error("move POST failed:", e);
    return NextResponse.json({ error: "Could not save. Try again." }, { status: 500 });
  }
}

// PATCH ?id=: change one entry's title, amount, direction and date. The person stays the same.
export async function PATCH(request) {
  const uid = await currentUserId();
  if (!uid) return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Bad id" }, { status: 400 });
  let b = {};
  try { b = await request.json(); } catch {}
  const title = typeof b.title === "string" ? b.title.trim() : "";
  const amount = Math.round(Number(b.amount) * 100) / 100;
  const direction = b.direction === "got" ? "got" : b.direction === "gave" ? "gave" : null;
  const date = cleanDate(b.date);

  if (!direction) return NextResponse.json({ error: "Choose I gave or I got." }, { status: 400 });
  if (!title || title.length > 60) return NextResponse.json({ error: "Enter what it was for (up to 60 characters)." }, { status: 400 });
  if (!(amount > 0) || amount > 1e9) return NextResponse.json({ error: "Enter an amount above zero." }, { status: 400 });
  if (!date) return NextResponse.json({ error: "Pick a valid date." }, { status: 400 });

  try {
    await ensureTables();
    const rows = await sql()`UPDATE money_moves SET title = ${title}, amount = ${amount}, direction = ${direction}, happened_on = ${date}
      WHERE id = ${id} AND user_id = ${uid} RETURNING id, contact_id`;
    if (!rows.length) return NextResponse.json({ error: "That entry no longer exists." }, { status: 404 });
    return NextResponse.json({ ok: true, id: rows[0].id, contactId: rows[0].contact_id });
  } catch (e) {
    console.error("move PATCH failed:", e);
    return NextResponse.json({ error: "Could not save. Try again." }, { status: 500 });
  }
}

// DELETE ?id=: remove one entry.
export async function DELETE(request) {
  const uid = await currentUserId();
  if (!uid) return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Bad id" }, { status: 400 });
  try {
    await ensureTables();
    const rows = await sql()`DELETE FROM money_moves WHERE id = ${id} AND user_id = ${uid} RETURNING id`;
    if (!rows.length) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("move DELETE failed:", e);
    return NextResponse.json({ error: "Could not delete. Try again." }, { status: 500 });
  }
}
