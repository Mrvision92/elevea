import { afterAll } from "vitest";
import { admin } from "./fixtures";

/**
 * Les comptes de test (…@integration.test) restent en base pour l'audit,
 * mais leurs fiches professeur, leurs cours et les produits de test
 * (slug « test-… ») sont retirés de la vitrine.
 */
afterAll(async () => {
  await admin.from("products").update({ published: false }).like("slug", "test-%").eq("published", true);
  const ids: string[] = [];
  for (let page = 1; ; page++) {
    const { data } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    const users = data?.users ?? [];
    ids.push(...users.filter((u) => u.email?.endsWith("@integration.test")).map((u) => u.id));
    if (users.length < 200) break;
  }
  if (!ids.length) return;
  await admin.from("teacher_profiles").update({ status: "suspended" }).in("user_id", ids).eq("status", "approved");
  await admin.from("courses").update({ status: "cancelled", cancelled_at: new Date().toISOString(), cancel_reason: "test" }).in("teacher_id", ids).in("status", ["open", "forming", "confirmed"]);
});
