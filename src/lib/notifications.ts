import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export const getUnreadCount = cache(async (userId: string): Promise<number> => {
  const db = await createClient();
  const { count } = await db.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).is("read_at", null);
  return count ?? 0;
});
