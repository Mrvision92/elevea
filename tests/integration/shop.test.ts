import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../src/lib/database.types";
import { admin, createUser, data, family, rpc, signIn, url } from "./fixtures";

type Res = { ok: boolean; error?: string; products?: string[] };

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

const cart = (actor: string, products: string[]) => rpc<Res>("create_cart_purchase", { p_actor: actor, p_products: products, p_provider: "demo" });

/** Achat payé d'un panier (paiement simulé confirmé par la vraie fonction). */
async function buy(parentId: string, productIds: string | string[]) {
  const ids = Array.isArray(productIds) ? productIds : [productIds];
  const res = await rpc<Res & { payment_id: string; amount_cents: number; items: { id: string; price_cents: number }[] }>("create_cart_purchase", { p_actor: parentId, p_products: ids, p_provider: "demo" });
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
    const pay = data(await admin.from("payments").select("kind, credits, unit_price_cents, amount_cents, status, payment_items(product_id, price_cents)").eq("id", res.payment_id).single());
    expect(pay).toMatchObject({ kind: "product", credits: 1, unit_price_cents: 799, amount_cents: 799, status: "paid", payment_items: [{ product_id: p.id, price_cents: 799 }] });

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
    expect(await cart(fam.parent.id, [p.id])).toMatchObject({ ok: false, error: "owned", products: [p.id] });
    expect(await cart(fam.student!.id, [p.id])).toMatchObject({ ok: false, error: "forbidden" });
    expect(await cart(fam.parent.id, [])).toMatchObject({ ok: false, error: "empty" });

    const draft = await product({ published: false });
    expect(await cart(fam.parent.id, [draft.id])).toMatchObject({ ok: false, error: "unavailable", products: [draft.id] });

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

  it("panier : un paiement pour plusieurs produits, une notification par personne, remboursement du panier entier", async () => {
    const staff = await createUser("admin", "Equipe");
    const [a, b, c] = [await product({ price: 499 }), await product({ price: 499 }), await product({ price: 799, kind: "video" })];
    const fam = await family(0, { studentAccount: true });

    // Un produit déjà acheté bloque le panier et est signalé seul (le site le retire du panier).
    await buy(fam.parent.id, a.id);
    expect(await cart(fam.parent.id, [a.id, b.id, c.id])).toMatchObject({ ok: false, error: "owned", products: [a.id] });

    // Doublons ignorés ; prix relus dans le catalogue : 4,99 + 7,99.
    const res = await buy(fam.parent.id, [b.id, c.id, b.id]);
    expect(res.amount_cents).toBe(1298);
    expect(res.items.map((i) => i.id).sort()).toEqual([b.id, c.id].sort());
    const pay = data(await admin.from("payments").select("credits, unit_price_cents, amount_cents").eq("id", res.payment_id).single());
    expect(pay).toEqual({ credits: 1, unit_price_cents: 1298, amount_cents: 1298 });
    for (const id of [b.id, c.id]) {
      expect(await canAccess(fam.parent.id, id)).toBe(true);
      expect(await canAccess(fam.student!.id, id)).toBe(true);
    }

    // Une seule notification par personne pour le panier, vers la liste des guides.
    const notes = data(await admin.from("notifications").select("user_id, title, body, link_path").eq("dedupe_key", `product_ready:${res.payment_id}`));
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ user_id: fam.parent.id, title: "Vos 2 achats sont disponibles", link_path: "/parent/guides" });
    expect(notes[0].body).toContain(" et ");
    const studentNotes = data(await admin.from("notifications").select("link_path").eq("user_id", fam.student!.id).like("dedupe_key", `product_ready:${res.payment_id}:%`));
    expect(studentNotes).toEqual([{ link_path: "/eleve/guides" }]);

    // Les articles d'un paiement ne sont lisibles que par la famille (et l'équipe).
    const asParent = await signIn(fam.parent.email);
    expect(data(await asParent.from("payment_items").select("product_id").eq("payment_id", res.payment_id))).toHaveLength(2);
    const other = await family(0);
    const asOther = await signIn(other.parent.email);
    expect(data(await asOther.from("payment_items").select("product_id").eq("payment_id", res.payment_id))).toEqual([]);

    // Remboursement : le panier entier, l'accès à chaque produit est retiré (pas celui acheté à part).
    const refund = await rpc<Res & { amount_cents: number }>("request_credit_refund", {
      p_payment: res.payment_id,
      p_credits: 1,
      p_reason: "requested_by_customer",
      p_idempotency_key: randomUUID(),
      p_actor: staff.id,
    });
    expect(refund).toMatchObject({ ok: true, amount_cents: 1298 });
    expect(await canAccess(fam.student!.id, b.id)).toBe(false);
    expect(await canAccess(fam.student!.id, c.id)).toBe(false);
    expect(await canAccess(fam.student!.id, a.id)).toBe(true);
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
