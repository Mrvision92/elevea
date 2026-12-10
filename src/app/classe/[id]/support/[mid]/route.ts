import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/** Support PDF du cours : lien signé de courte durée, seulement pour les participants. */
export async function GET(request: NextRequest, ctx: RouteContext<"/classe/[id]/support/[mid]">) {
  const { id, mid } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id) || !/^[0-9a-f-]{36}$/.test(mid)) return new NextResponse("Introuvable", { status: 404 });
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.redirect(new URL(`/connexion?next=/classe/${id}`, request.url));
  const { data } = await supabase.rpc("get_course_join", { p_course: id });
  const isAdmin = (await supabase.rpc("is_admin")).data === true;
  if (!(data as { allowed?: boolean } | null)?.allowed && !isAdmin) return new NextResponse("Accès refusé", { status: 403 });
  const admin = createAdminClient();
  const { data: mat } = await admin.from("materials").select("storage_path, title").eq("id", mid).eq("course_id", id).maybeSingle();
  if (!mat) return new NextResponse("Introuvable", { status: 404 });
  const { data: signed } = await admin.storage.from("supports").createSignedUrl(mat.storage_path, 120, { download: false });
  if (!signed?.signedUrl) return new NextResponse("Indisponible", { status: 503 });
  return NextResponse.redirect(signed.signedUrl);
}
