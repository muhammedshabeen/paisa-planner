import { NextResponse } from "next/server";
import { cleanEmail, setSession, setupProblem, verifyPassword } from "../../../lib/auth";
import { ensureTables, sql } from "../../../lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FAILS = 5;

export async function POST(request) {
  let body = {};
  try { body = await request.json(); } catch {}
  const email = cleanEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password) return NextResponse.json({ error: "Enter your email and password." }, { status: 400 });

  const setup = setupProblem();
  if (setup) return NextResponse.json({ error: "The app is not set up yet: " + setup }, { status: 500 });

  try {
    await ensureTables();
    const q = sql();
    const [lock] = await q`SELECT fails, (locked_until IS NOT NULL AND locked_until > now()) AS locked FROM login_fails WHERE email = ${email}`;
    if (lock?.locked) {
      return NextResponse.json({ error: "Too many wrong tries. Wait 15 minutes and try again." }, { status: 429 });
    }

    const [user] = await q`SELECT id, pass_hash FROM users WHERE email = ${email}`;
    const ok = await verifyPassword(password, user?.pass_hash);
    if (!user || !ok) {
      if ((lock?.fails ?? 0) + 1 >= MAX_FAILS) {
        await q`INSERT INTO login_fails (email, fails, locked_until) VALUES (${email}, 0, now() + interval '15 minutes')
          ON CONFLICT (email) DO UPDATE SET fails = 0, locked_until = EXCLUDED.locked_until`;
      } else {
        await q`INSERT INTO login_fails (email, fails) VALUES (${email}, 1)
          ON CONFLICT (email) DO UPDATE SET fails = login_fails.fails + 1, locked_until = NULL`;
      }
      return NextResponse.json({ error: "Wrong email or password." }, { status: 401 });
    }

    await q`DELETE FROM login_fails WHERE email = ${email}`;
    return setSession(NextResponse.json({ ok: true }), user.id);
  } catch (e) {
    console.error("login failed:", e);
    return NextResponse.json({ error: "Could not reach the database. Check DATABASE_URL in Vercel, then try again." }, { status: 500 });
  }
}
