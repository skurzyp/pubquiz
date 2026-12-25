import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getStrings } from "@/components/admin/language.server";
import { LoginForm } from "@/components/admin/LoginForm";
import { TopBar } from "@/components/admin/TopBar";
import ui from "@/components/admin/ui.module.css";
import { mayEnter, returnPath, session, SESSION_COOKIE } from "@/lib/password";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getStrings()).login.title };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ to?: string | string[] }> }) {
  const t = (await getStrings()).login;
  const { to } = await searchParams;
  const path = returnPath(typeof to === "string" ? to : undefined);
  if (mayEnter((await cookies()).get(SESSION_COOKIE)?.value)) redirect(path);
  return (
    <main className={ui.page}>
      <TopBar back={false} />
      <h1>{t.title}</h1>
      {session() ? <LoginForm to={path} /> : <p className={ui.warning} style={{ marginTop: "1.5rem" }}>{t.notSet}</p>}
    </main>
  );
}
