import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const TEAMS = /^https:\/\/(teams\.microsoft\.com|teams\.live\.com|teams\.cloud\.microsoft)\//;

/** « Rejoindre sur Teams » : vérifie la fenêtre d'accès, note l'entrée, puis redirige vers la réunion. */
export async function GET(request: NextRequest, ctx: RouteContext<"/classe/[id]/teams">) {
  const { id } = await ctx.params;
  const back = new URL(`/classe/${id}`, request.url);
  if (!/^[0-9a-f-]{36}$/.test(id)) return NextResponse.redirect(new URL("/", request.url));
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    const login = new URL("/connexion", request.url);
    login.searchParams.set("next", `/classe/${id}`);
    return NextResponse.redirect(login);
  }
  const { data } = await supabase.rpc("get_course_join", { p_course: id });
  const join = data as { allowed?: boolean; role?: string; teams_url?: string | null } | null;
  if (!join?.allowed || !join.teams_url || !TEAMS.test(join.teams_url)) {
    back.searchParams.set("teams", "ferme");
    return NextResponse.redirect(back);
  }
  if (join.role !== "teacher") {
    await createAdminClient().rpc("record_join", { p_course: id, p_user: auth.user.id });
  }
  return NextResponse.redirect(join.teams_url);
}
