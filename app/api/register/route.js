import { NextResponse } from "next/server";
import { cleanEmail, emailOk, hashPassword, passwordProblem, setSession, setupProblem } from "../../../lib/auth";
import { ensureTables, sql } from "../../../lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  let body = {};
  try { body = await request.json(); } catch {}
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = cleanEmail(body.email);
  const password = body.password;

  if (!name || name.length > 40) return NextResponse.json({ error: "Enter your name (up to 40 characters)." }, { status: 400 });
  if (!emailOk(email)) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  const problem = passwordProblem(password);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });

  const setup = setupProblem();
  if (setup) return NextResponse.json({ error: "The app is not set up yet: " + setup }, { status: 500 });

  try {
    await ensureTables();
    const q = sql();
    const hash = await hashPassword(password);
    const [row] = await q`INSERT INTO users (email, name, pass_hash) VALUES (${email}, ${name}, ${hash})
      ON CONFLICT (email) DO NOTHING RETURNING id`;
    if (!row) return NextResponse.json({ error: "An account with this email already exists. Log in instead." }, { status: 409 });

    // The very first account takes over the planner saved by the old single-password version.
    const [{ count }] = await q`SELECT count(*)::int AS count FROM users`;
    if (count === 1) {
      await q`INSERT INTO user_state (user_id, data, updated_at)
        SELECT ${row.id}, data, updated_at FROM planner_state WHERE id = 1
        ON CONFLICT (user_id) DO NOTHING`;
      await q`DELETE FROM planner_state WHERE id = 1`;
    }

    return setSession(NextResponse.json({ ok: true }), row.id);
  } catch (e) {
    console.error("register failed:", e);
    return NextResponse.json({ error: "Could not reach the database. Check DATABASE_URL in Vercel, then try again." }, { status: 500 });
  }
}
