import { describe, expect, it, beforeAll } from "vitest";
import { randomUUID } from "node:crypto";
import { admin, approvedTeacher, balance, buyCredits, createUser, data, decide, family, openCourse, requestCourse, rpc } from "./fixtures";

type Res = { ok: boolean; error?: string; credits?: number };

/** Carte cadeau achetée et payée par `buyer` ; renvoie son code. */
async function paidGiftCard(buyerId: string, credits = 12) {
  const res = await rpc<{ ok: boolean; payment_id: string; gift_card_id: string; amount_cents: number }>("create_gift_card_purchase", {
    p_actor: buyerId,
    p_credits: credits,
    p_provider: "demo",
    p_recipient: "Camille",
    p_message: "Bon anniversaire",
  });
  expect(res.ok).toBe(true);
  const card = data(await admin.from("gift_cards").select("code, status").eq("id", res.gift_card_id).single());
  expect(card.status).toBe("pending");
  const confirm = await rpc<{ outcome: string; kind: string }>("confirm_credit_purchase", {
    p_payment: res.payment_id,
    p_amount: res.amount_cents,
    p_currency: "eur",
    p_provider_payment_id: `pi_${randomUUID().slice(0, 8)}`,
    p_method: "card:visa",
  });
  expect(confirm).toMatchObject({ outcome: "confirmed", kind: "gift_card" });
  return { code: card.code, paymentId: res.payment_id, cardId: res.gift_card_id, amount: res.amount_cents };
}

const redeem = (code: string, actor: string) => rpc<Res>("redeem_gift_card", { p_code: code, p_actor: actor });

describe("cartes cadeaux", () => {
  it("6, 12 ou 18 crédits ; un autre montant est refusé", async () => {
    const buyer = await createUser("parent", "Acheteur");
    const packs = data(await admin.from("app_settings").select("gift_card_packs").single()).gift_card_packs as { credits: number }[];
    expect(packs.map((p) => p.credits)).toEqual([6, 12, 18]);
    const bad = await rpc<Res>("create_gift_card_purchase", { p_actor: buyer.id, p_credits: 7, p_provider: "demo", p_recipient: "", p_message: "" });
    expect(bad).toMatchObject({ ok: false, error: "pack" });
  });

  it("payée, la carte n'ajoute rien à l'acheteur ; la famille qui l'utilise reçoit les crédits, une seule fois", async () => {
    const buyer = await family(0);
    const { code, amount } = await paidGiftCard(buyer.parent.id, 12);
    expect(amount).toBe(12 * 1350);
    expect(await balance(buyer.parent.id)).toEqual({ available: 0, reserved: 0 });

    const receiver = await family(0);
    // Saisie approximative : minuscules, espaces, tirets oubliés.
    const ok = await redeem(` ${code.replaceAll("-", "").toLowerCase()} `, receiver.parent.id);
    expect(ok).toMatchObject({ ok: true, credits: 12 });
    expect(await balance(receiver.parent.id)).toEqual({ available: 12, reserved: 0 });

    const other = await family(0);
    expect(await redeem(code, other.parent.id)).toMatchObject({ ok: false, error: "already_used" });
    expect(await redeem(code, receiver.parent.id)).toMatchObject({ ok: false, error: "already_used" });
    expect(await balance(receiver.parent.id)).toEqual({ available: 12, reserved: 0 });

    const notes = data(await admin.from("notifications").select("kind").eq("user_id", buyer.parent.id));
    expect(notes.map((n) => n.kind)).toEqual(expect.arrayContaining(["gift_card_ready", "gift_card_used"]));
  });

  it("une carte non payée, expirée ou inconnue ne donne rien", async () => {
    const buyer = await createUser("parent", "Acheteur");
    const receiver = await family(0);
    const pending = await rpc<{ gift_card_id: string }>("create_gift_card_purchase", { p_actor: buyer.id, p_credits: 6, p_provider: "demo", p_recipient: "", p_message: "" });
    const pendingCode = data(await admin.from("gift_cards").select("code").eq("id", pending.gift_card_id).single()).code;
    expect(await redeem(pendingCode, receiver.parent.id)).toMatchObject({ ok: false, error: "unknown" });
    expect(await redeem("AAAA-BBBB-CCCC", receiver.parent.id)).toMatchObject({ ok: false, error: "unknown" });

    const { code, cardId } = await paidGiftCard(buyer.id, 6);
    data(await admin.from("gift_cards").update({ expires_at: new Date(Date.now() - 60_000).toISOString() }).eq("id", cardId));
    expect(await redeem(code, receiver.parent.id)).toMatchObject({ ok: false, error: "expired" });
    expect(await balance(receiver.parent.id)).toEqual({ available: 0, reserved: 0 });
  });

  it("une carte non utilisée se rembourse en entier et son code est annulé ; une carte utilisée ne se rembourse plus", async () => {
    const staff = await createUser("admin", "Equipe");
    const buyer = await createUser("parent", "Acheteur");
    const refund = (payment: string, credits: number) =>
      rpc<Res>("request_credit_refund", { p_payment: payment, p_credits: credits, p_reason: "requested_by_customer", p_idempotency_key: randomUUID(), p_actor: staff.id });

    const a = await paidGiftCard(buyer.id, 18);
    expect(await refund(a.paymentId, 6)).toMatchObject({ ok: false, error: "gift_card_whole" });
    expect(await refund(a.paymentId, 18)).toMatchObject({ ok: true });
    expect(data(await admin.from("gift_cards").select("status").eq("id", a.cardId).single()).status).toBe("cancelled");
    const receiver = await family(0);
    expect(await redeem(a.code, receiver.parent.id)).toMatchObject({ ok: false, error: "cancelled" });

    const b = await paidGiftCard(buyer.id, 6);
    expect(await redeem(b.code, receiver.parent.id)).toMatchObject({ ok: true });
    expect(await refund(b.paymentId, 6)).toMatchObject({ ok: false, error: "gift_card_used" });
  });
});

describe("parrainage", () => {
  it("chaque parent a un code ; inscrit avec ce code, le premier pack de 10 crédits ou plus offre 1 crédit au parrain, une fois", async () => {
    const sponsor = await createUser("parent", "Parrain");
    const code = data(await admin.from("profiles").select("referral_code").eq("id", sponsor.id).single()).referral_code!;
    expect(code).toMatch(/^[A-Z2-9]{6}$/);

    // Inscription avec le code (métadonnées du compte, comme le formulaire d'inscription).
    const email = `parent-${randomUUID().slice(0, 8)}@integration.test`;
    const created = await admin.auth.admin.createUser({
      email,
      password: "Test-Integration-2026!",
      email_confirm: true,
      user_metadata: { first_name: "Filleul", last_name: "Integration", referral_code: code.toLowerCase() },
    });
    const newcomer = created.data.user!.id;
    expect(data(await admin.from("referrals").select("referrer_id").eq("referred_id", newcomer).single()).referrer_id).toBe(sponsor.id);

    await buyCredits(newcomer, 2);
    expect(await balance(sponsor.id)).toEqual({ available: 0, reserved: 0 });
    await buyCredits(newcomer, 10);
    expect(await balance(sponsor.id)).toEqual({ available: 1, reserved: 0 });
    await buyCredits(newcomer, 20);
    expect(await balance(sponsor.id)).toEqual({ available: 1, reserved: 0 });

    const r = data(await admin.from("referrals").select("rewarded_at").eq("referred_id", newcomer).single());
    expect(r.rewarded_at).not.toBeNull();
    const ledger = data(await admin.from("credit_ledger").select("kind, delta_available").eq("guardian_id", sponsor.id));
    expect(ledger).toEqual([{ kind: "referral", delta_available: 1 }]);
  });

  it("une carte cadeau achetée par le filleul ne compte pas", async () => {
    const sponsor = await createUser("parent", "Parrain");
    const code = data(await admin.from("profiles").select("referral_code").eq("id", sponsor.id).single()).referral_code!;
    const newcomer = await createUser("parent", "Filleul");
    expect(await rpc<Res>("apply_referral_code", { p_code: code, p_actor: newcomer.id })).toMatchObject({ ok: true });
    await paidGiftCard(newcomer.id, 18);
    expect(await balance(sponsor.id)).toEqual({ available: 0, reserved: 0 });
  });

  it("refusé : son propre code, un code inconnu, un deuxième parrain, ou après un premier achat", async () => {
    const sponsor = await createUser("parent", "Parrain");
    const code = data(await admin.from("profiles").select("referral_code").eq("id", sponsor.id).single()).referral_code!;
    expect(await rpc<Res>("apply_referral_code", { p_code: code, p_actor: sponsor.id })).toMatchObject({ ok: false, error: "self" });

    const late = await family(2);
    expect(await rpc<Res>("apply_referral_code", { p_code: code, p_actor: late.parent.id })).toMatchObject({ ok: false, error: "too_late" });
    expect(await rpc<Res>("apply_referral_code", { p_code: "ZZZZZZ", p_actor: late.parent.id })).toMatchObject({ ok: false, error: "unknown" });

    const fresh = await createUser("parent", "Filleul");
    expect(await rpc<Res>("apply_referral_code", { p_code: code, p_actor: fresh.id })).toMatchObject({ ok: true });
    const other = await createUser("parent", "Autre");
    const otherCode = data(await admin.from("profiles").select("referral_code").eq("id", other.id).single()).referral_code!;
    expect(await rpc<Res>("apply_referral_code", { p_code: otherCode, p_actor: fresh.id })).toMatchObject({ ok: false, error: "already" });
  });
});

describe("anniversaire", () => {
  let teacher: Awaited<ReturnType<typeof approvedTeacher>>;
  beforeAll(async () => {
    teacher = await approvedTeacher();
  });

  /** Jour et mois d'aujourd'hui à Bruxelles. */
  const today = () => {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels", day: "numeric", month: "numeric" }).formatToParts(new Date());
    const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
    return { birth_day: get("day"), birth_month: get("month") };
  };
  const setBirthday = async (childId: string, knownDaysAgo: number) => {
    data(await admin.from("children").update(today()).eq("id", childId));
    data(await admin.from("children").update({ birthday_set_at: new Date(Date.now() - knownDaysAgo * 86_400_000).toISOString() }).eq("id", childId));
  };

  it("1 crédit le jour J pour un élève qui a suivi un cours, une fois par an ; rien sans cours ni pour une date toute récente", async () => {
    // Un cours validé à quatre : les quatre élèves ont « suivi un cours ».
    const families = await Promise.all([family(2), family(2), family(2), family(2)]);
    const course = await openCourse(teacher.id);
    for (const f of families) {
      const req = await requestCourse(course, f.childId, f.parent.id);
      await decide(req.request_id!, teacher.id, true);
    }
    const [student, recent] = families;
    const noCourse = await family(0);

    await setBirthday(student!.childId, 40);
    await setBirthday(recent!.childId, 5);
    await setBirthday(noCourse.childId, 40);

    await rpc("grant_birthday_credits", {});
    expect(await balance(student!.parent.id)).toEqual({ available: 1, reserved: 0 });
    expect(await balance(recent!.parent.id)).toEqual({ available: 0, reserved: 0 });
    expect(await balance(noCourse.parent.id)).toEqual({ available: 0, reserved: 0 });

    // La maintenance tourne plusieurs fois par jour : le cadeau reste unique.
    await rpc("grant_birthday_credits", {});
    await rpc("grant_birthday_credits", {});
    expect(await balance(student!.parent.id)).toEqual({ available: 1, reserved: 0 });
    const notes = data(await admin.from("notifications").select("title").eq("user_id", student!.parent.id).eq("kind", "birthday_gift"));
    expect(notes).toHaveLength(1);
  });

  it("une date impossible est refusée", async () => {
    const f = await family(0);
    const res = await admin.from("children").update({ birth_day: 31, birth_month: 4 }).eq("id", f.childId);
    expect(res.error).not.toBeNull();
    const half = await admin.from("children").update({ birth_day: 12, birth_month: null }).eq("id", f.childId);
    expect(half.error).not.toBeNull();
  });
});
