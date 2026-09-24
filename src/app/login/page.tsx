import { redirect } from "next/navigation";
import { pageUser } from "@/lib/server/page";
import { AuthForm } from "@/components/AuthForms";

export const metadata = { title: "Log in" };
export default async function Login() {
  if (await pageUser()) redirect("/dashboard");
  return <div className="auth"><h1>Log in</h1><AuthForm mode="login" /></div>;
}
