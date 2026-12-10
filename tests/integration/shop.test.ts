import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../src/lib/database.types";
import { admin, createUser, data, family, rpc, signIn, url } from "./fixtures";

type Res = { ok: boolean; error?: string };

/** Produit de test (pas de vrai fichier : seuls les droits sont vérifiés ici). */
async function product(opts: { published?: boolean; price?: number; kind?: "pdf" | "video" } = {}) {
  const slug = `test-${randomUUID().slice(0, 8)}`;
  const kind = opts.kind ?? "pdf";
  return data(
    await admin
      .from("products")
      .insert({
        slug,
        kind,
        title: `Guide de test ${slug}`,
        summary: "Un guide utilisé par les tests d'intégration.",
        price_cents: opts.price ?? 499,
        pages: kind === "pdf" ? 4 : null,
        duration_seconds: kind === "video" ? 60 : null,
        file_path: `tests/${slug}.${kind === "pdf" ? "pdf" : "mp4"}`,
        published: opts.published ?? true,
      })
      .select("id, slug")
      .single(),
  );
}

/** Achat payé (paiement simulé confirmé par la vraie fonction). */
async function buy(parentId: string, productId: string) {
  const res = await rpc<Res & { payment_id: string; amount_cents: number }>("create_product_purchase", { p_actor: parentId, p_product: productId, p_provider: "demo" });
  expect(res.ok).toBe(true);
  const confirm = await rpc<{ outcome: string; kind: string }>("confirm_credit_purchase", {
    p_payment: res.payment_id,
    p_amount: res.amount_cents,
    p_currency: "eur",
    p_provider_payment_id: `pi_${randomUUID().slice(0, 8)}`,
    p_method: "bancontact",
  });
  expect(confirm).toMatchObject({ outcome: "confirmed", kind: "product" });
  return res;
}

const canAccess = (user: string, productId: string) => rpc<boolean>("can_access_product", { p_user: user, p_product: productId });

describe("boutique", () => {
  it("le prix vient du produit ; l'achat donne accès au parent et à l'élève rattaché, pas aux autres", async () => {
    const p = await product({ price: 799, kind: "video" });
    const fam = await family(0, { studentAccount: true });
    const res = await buy(fam.parent.id, p.id);
    expect(res.amount_cents).toBe(799);
    const pay = data(await admin.from("payments").select("kind, credits, unit_price_cents, amount_cents, status, product_id").eq("id", res.payment_id).single());
    expect(pay).toMatchObject({ kind: "product", credits: 1, unit_price_cents: 799, amount_cents: 799, status: "paid", product_id: p.id });

    expect(await canAccess(fam.parent.id, p.id)).toBe(true);
    expect(await canAccess(fam.student!.id, p.id)).toBe(true);
    const other = await family(0, { studentAccount: true });
    expect(await canAccess(other.parent.id, p.id)).toBe(false);
    expect(await canAccess(other.student!.id, p.id)).toBe(false);

    // Lecture par la session (RLS) : la famille voit son accès, l'autre famille rien.
    const asStudent = await signIn(fam.student!.email);
    expect(data(await asStudent.from("product_access").select("product_id")).map((a) => a.product_id)).toEqual([p.id]);
    const asOther = await signIn(other.parent.email);
    expect(data(await asOther.from("product_access").select("product_id"))).toEqual([]);

    // Aucun crédit n'est ajouté par un achat de la boutique.
    expect(data(await admin.from("credit_ledger").select("id").eq("payment_id", res.payment_id))).toEqual([]);

    const notes = data(await admin.from("notifications").select("user_id, link_path").eq("kind", "product_ready").in("user_id", [fam.parent.id, fam.student!.id]));
    expect(notes.map((n) => n.link_path).sort()).toEqual([`/eleve/guides/${p.slug}`, `/parent/guides/${p.slug}`]);
  });

  it("déjà acheté, produit retiré ou compte non parent : l'achat est refusé", async () => {
    const p = await product();
    const fam = await family(0, { studentAccount: true });
    await buy(fam.parent.id, p.id);
    expect(await rpc<Res>("create_product_purchase", { p_actor: fam.parent.id, p_product: p.id, p_provider: "demo" })).toMatchObject({ ok: false, error: "owned" });
    expect(await rpc<Res>("create_product_purchase", { p_actor: fam.student!.id, p_product: p.id, p_provider: "demo" })).toMatchObject({ ok: false, error: "forbidden" });

    const draft = await product({ published: false });
    expect(await rpc<Res>("create_product_purchase", { p_actor: fam.parent.id, p_product: draft.id, p_provider: "demo" })).toMatchObject({ ok: false, error: "unavailable" });

    // Retiré de la boutique après l'achat : la famille garde l'accès.
    data(await admin.from("products").update({ published: false }).eq("id", p.id));
    expect(await canAccess(fam.parent.id, p.id)).toBe(true);
  });

  it("un remboursement retire l'accès ; la famille peut racheter ensuite", async () => {
    const staff = await createUser("admin", "Equipe");
    const p = await product();
    const fam = await family(0, { studentAccount: true });
    const { payment_id } = await buy(fam.parent.id, p.id);

    const refund = await rpc<Res & { refund_id: string }>("request_credit_refund", {
      p_payment: payment_id,
      p_credits: 1,
      p_reason: "requested_by_customer",
      p_idempotency_key: randomUUID(),
      p_actor: staff.id,
    });
    expect(refund.ok).toBe(true);
    expect(await canAccess(fam.parent.id, p.id)).toBe(false);
    expect(await canAccess(fam.student!.id, p.id)).toBe(false);
    await rpc("settle_refund", { p_refund: refund.refund_id, p_status: "succeeded", p_provider_refund_id: `re_${randomUUID().slice(0, 8)}`, p_failure: null });
    expect(data(await admin.from("payments").select("status").eq("id", payment_id).single()).status).toBe("refunded");

    await buy(fam.parent.id, p.id);
    expect(await canAccess(fam.student!.id, p.id)).toBe(true);
  });

  it("un visiteur voit les produits publiés, jamais le chemin du fichier", async () => {
    const draft = await product({ published: false });
    const anon = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "", {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const listed = data(await anon.from("products").select("id, slug, price_cents"));
    expect(listed.some((r) => r.id === draft.id)).toBe(false);
    const leak = await anon.from("products").select("file_path").limit(1);
    expect(leak.error).not.toBeNull();
    const files = await anon.storage.from("produits").list("demo");
    expect(files.data ?? []).toEqual([]);
  });
});
