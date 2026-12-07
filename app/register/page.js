import { redirect } from "next/navigation";
import { currentUserId } from "../../lib/auth";
import AuthForm from "../AuthForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create account" };

export default async function Register() {
  if (await currentUserId()) redirect("/");
  return <AuthForm mode="register" />;
}
