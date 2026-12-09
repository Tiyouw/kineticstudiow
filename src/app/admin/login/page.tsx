import { redirect } from "next/navigation";
import { getSession } from "@/cms/auth";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getSession()) redirect("/admin");
  return (
    <main className="login">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/assets/badge-full.png" alt="Kinetic Studiow" width={96} height={96} />
      <h1 className="disp">Kinetic Admin</h1>
      <LoginForm />
    </main>
  );
}
