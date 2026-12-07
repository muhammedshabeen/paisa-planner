import { redirect } from "next/navigation";
import { currentUserId } from "../../lib/auth";
import AuthForm from "../AuthForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Log in" };

export default async function Login() {
  if (await currentUserId()) redirect("/");
  return <AuthForm mode="login" />;
}
