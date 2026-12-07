import { redirect } from "next/navigation";
import { currentUserId } from "../lib/auth";
import { ensureTables, sql } from "../lib/db";
import Planner from "./Planner";

export const dynamic = "force-dynamic";

export default async function Home() {
  const uid = await currentUserId();
  if (!uid) redirect("/login");
  await ensureTables();
  const [user] = await sql()`SELECT name FROM users WHERE id = ${uid}`;
  if (!user) redirect("/login");
  return <Planner uid={uid} name={user.name} />;
}
