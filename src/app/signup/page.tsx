import { redirect } from "next/navigation";
import { pageUser } from "@/lib/server/page";
import { AuthForm } from "@/components/AuthForms";

export const metadata = { title: "Create account" };
export default async function Signup() {
  if (await pageUser()) redirect("/dashboard");
  return <div className="auth"><h1>Create your account</h1><AuthForm mode="signup" /></div>;
}
