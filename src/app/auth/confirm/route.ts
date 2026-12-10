import { type EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-next";

/** Lien reçu par e-mail : confirmation d'adresse ou réinitialisation. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = safeNext(searchParams.get("next"), "/");
  const base = request.nextUrl.clone();
  base.search = "";

  if (tokenHash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      base.pathname = type === "recovery" ? "/nouveau-mot-de-passe" : next.split("?")[0]!;
      if (type !== "recovery") {
        const q = next.split("?")[1];
        if (q) base.search = `?${q}`;
      }
      return NextResponse.redirect(base);
    }
  }
  base.pathname = "/connexion";
  base.searchParams.set("lien", "expire");
  return NextResponse.redirect(base);
}
