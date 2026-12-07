import { neon } from "@neondatabase/serverless";

let ready = null;

export function sql() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  return neon(process.env.DATABASE_URL);
}

// Creates the tables the first time the app runs, so there is no SQL to run by hand.
export function ensureTables() {
  if (!ready) {
    const q = sql();
    ready = (async () => {
      await q`CREATE TABLE IF NOT EXISTS users (
        id serial PRIMARY KEY,
        email text NOT NULL UNIQUE,
        name text NOT NULL,
        pass_hash text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )`;
      // One planner per user. Deleting a user deletes their planner.
      await q`CREATE TABLE IF NOT EXISTS user_state (
        user_id int PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        data jsonb NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
      )`;
      // Wrong-password counter per email: 5 misses locks that email for 15 minutes.
      await q`CREATE TABLE IF NOT EXISTS login_fails (
        email text PRIMARY KEY,
        fails int NOT NULL DEFAULT 0,
        locked_until timestamptz
      )`;
      // Left from the single-password version. The first account to register takes over its data.
      await q`CREATE TABLE IF NOT EXISTS planner_state (
        id int PRIMARY KEY,
        data jsonb NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
      )`;
    })().catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}
