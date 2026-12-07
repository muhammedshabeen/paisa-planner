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
      // Money lent and borrowed. "contacts" are just names you deal with, not app accounts.
      await q`CREATE TABLE IF NOT EXISTS contacts (
        id serial PRIMARY KEY,
        user_id int NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )`;
      await q`CREATE UNIQUE INDEX IF NOT EXISTS contacts_user_name ON contacts (user_id, lower(name))`;
      // direction: 'gave' = money went out to them (they owe you), 'got' = money came in from them (you owe them, or they paid back)
      await q`CREATE TABLE IF NOT EXISTS money_moves (
        id serial PRIMARY KEY,
        user_id int NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        contact_id int NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
        direction text NOT NULL CHECK (direction IN ('gave', 'got')),
        amount numeric(12, 2) NOT NULL CHECK (amount > 0),
        title text NOT NULL,
        happened_on date NOT NULL DEFAULT current_date,
        created_at timestamptz NOT NULL DEFAULT now()
      )`;
      await q`CREATE INDEX IF NOT EXISTS money_moves_user ON money_moves (user_id, contact_id)`;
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
