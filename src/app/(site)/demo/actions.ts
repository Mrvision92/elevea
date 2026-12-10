"use server";
import { redirect } from "next/navigation";
import { demoMode } from "@/lib/env";
import { DEMO_ACCOUNTS } from "@/config/demo";
import { createClient } from "@/lib/supabase/server";
import { homeForRole } from "@/lib/auth";

export async function demoSignIn(form: FormData) {
  if (!demoMode) redirect("/");
  const account = DEMO_ACCOUNTS.find((a) => a.email === form.get("email"));
  if (!account) redirect("/demo");
  const supabase = await createClient();
  await supabase.auth.signOut();
  const { error } = await supabase.auth.signInWithPassword({ email: account.email, password: account.password });
  if (error) redirect("/connexion");
  redirect(homeForRole[account.role]);
}
