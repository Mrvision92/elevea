import { describe, expect, it, beforeAll } from "vitest";
import { admin, approvedTeacher, balance, buyCredits, data, decide, family, openCourse, requestCourse, rpc, signIn } from "./fixtures";

let teacher: Awaited<ReturnType<typeof approvedTeacher>>;

beforeAll(async () => {
  teacher = await approvedTeacher();
});

// 1 crédit = 1 heure de cours : un cours de 2 h utilise 2 crédits.
const C = 2;

describe("crédits : réserver, débiter à la validation, libérer", () => {
  it("une demande réserve 2 crédits (cours de 2 h) ; un refus les rend disponibles", async () => {
    const f = await family(2 * C);
    const course = await openCourse(teacher.id);
    const req = await requestCourse(course, f.childId, f.parent.id);
    expect(req).toMatchObject({ ok: true, credits: C });
    expect(await balance(f.parent.id)).toEqual({ available: C, reserved: C });
    expect(data(await admin.from("course_requests").select("credits").eq("id", req.request_id!).single()).credits).toBe(C);

    const res = await decide(req.request_id!, teacher.id, false);
    expect(res.ok).toBe(true);
    expect(await balance(f.parent.id)).toEqual({ available: 2 * C, reserved: 0 });
  });

  it("une demande retirée par la famille rend ses 2 crédits", async () => {
    const f = await family(C);
    const course = await openCourse(teacher.id);
    const req = await requestCourse(course, f.childId, f.parent.id);
    expect(await balance(f.parent.id)).toEqual({ available: 0, reserved: C });
    expect(await rpc("cancel_request", { p_request: req.request_id!, p_actor: f.parent.id })).toMatchObject({ ok: true });
    expect(await balance(f.parent.id)).toEqual({ available: C, reserved: 0 });
  });

  it("avec 1 seul crédit, la demande d'un cours de 2 h est refusée (no_credit)", async () => {
    const f = await family(1);
    const course = await openCourse(teacher.id);
    const req = await requestCourse(course, f.childId, f.parent.id);
    expect(req).toMatchObject({ ok: false, error: "no_credit", needed: C });
    expect(await balance(f.parent.id)).toEqual({ available: 1, reserved: 0 });
  });

  it("le cours est validé à la 4e acceptation : 2 crédits débités par élève, les autres demandes libérées", async () => {
    const families = await Promise.all([1, 2, 3, 4, 5].map(() => family(C)));
    const course = await openCourse(teacher.id);
    const reqs = [];
    for (const f of families) reqs.push((await requestCourse(course, f.childId, f.parent.id)).request_id!);

    for (let i = 0; i < 3; i++) {
      const r = await decide(reqs[i], teacher.id, true);
      expect(r.validated ?? false).toBe(false);
    }
    // 3 acceptés : toujours en formation, crédits seulement réservés.
    expect(data(await admin.from("courses").select("status").eq("id", course).single()).status).toBe("forming");
    expect(await balance(families[0].parent.id)).toEqual({ available: 0, reserved: C });

    const fourth = await decide(reqs[3], teacher.id, true);
    expect(fourth).toMatchObject({ ok: true, validated: true });
    expect(data(await admin.from("courses").select("status").eq("id", course).single()).status).toBe("confirmed");
    for (const f of families.slice(0, 4)) expect(await balance(f.parent.id)).toEqual({ available: 0, reserved: 0 });
    // La 5e demande est déclinée automatiquement et son crédit rendu.
    expect(data(await admin.from("course_requests").select("status").eq("id", reqs[4]).single()).status).toBe("declined");
    expect(await balance(families[4].parent.id)).toEqual({ available: C, reserved: 0 });
    const debits = data(await admin.from("credit_ledger").select("delta_reserved").in("request_id", reqs.slice(0, 4)).eq("kind", "debit"));
    expect(debits.map((d) => d.delta_reserved)).toEqual([-C, -C, -C, -C]);
    // Les familles validées sont prévenues (notification + e-mail en file d'attente).
    const notif = data(await admin.from("notifications").select("kind, body").eq("user_id", families[0].parent.id).eq("kind", "course_confirmed"));
    expect(notif.length).toBe(1);
    expect(notif[0]!.body).toContain("2 crédits ont été débités");
  });

  it("acceptations simultanées : jamais plus de 4 élèves ni plus de 4 débits", async () => {
    const families = await Promise.all([1, 2, 3, 4, 5, 6].map(() => family(C)));
    const course = await openCourse(teacher.id);
    const reqs: string[] = [];
    for (const f of families) reqs.push((await requestCourse(course, f.childId, f.parent.id)).request_id!);

    const results = await Promise.all(reqs.map((id) => decide(id, teacher.id, true)));
    expect(results.filter((r) => r.ok).length).toBe(4);
    expect(results.filter((r) => r.validated).length).toBe(1);

    const rows = data(await admin.from("course_requests").select("status").eq("course_id", course));
    expect(rows.filter((r) => r.status === "accepted").length).toBe(4);
    const debits = data(await admin.from("credit_ledger").select("id, kind, request_id").in("request_id", reqs).eq("kind", "debit"));
    expect(debits.length).toBe(4);
    const balances = await Promise.all(families.map((f) => balance(f.parent.id)));
    expect(balances.filter((b) => b.available === 0 && b.reserved === 0).length).toBe(4);
    expect(balances.filter((b) => b.available === C && b.reserved === 0).length).toBe(2);
  });

  it("moins de 4 élèves à l'échéance : cours annulé, crédits rendus", async () => {
    const families = await Promise.all([1, 2, 3].map(() => family(C)));
    const course = await openCourse(teacher.id);
    for (const f of families) {
      const r = await requestCourse(course, f.childId, f.parent.id);
      await decide(r.request_id!, teacher.id, true);
    }
    // L'échéance est dépassée (on la recule pour le test).
    data(await admin.from("courses").update({ deadline_at: new Date(Date.now() - 60_000).toISOString() }).eq("id", course));
    await rpc("run_maintenance", {});
    expect(data(await admin.from("courses").select("status").eq("id", course).single()).status).toBe("cancelled");
    for (const f of families) expect(await balance(f.parent.id)).toEqual({ available: C, reserved: 0 });
  });

  it("une demande ne peut plus être acceptée après l'échéance", async () => {
    const f = await family(C);
    const course = await openCourse(teacher.id);
    const r = await requestCourse(course, f.childId, f.parent.id);
    data(await admin.from("courses").update({ deadline_at: new Date(Date.now() - 60_000).toISOString() }).eq("id", course));
    expect(await decide(r.request_id!, teacher.id, true)).toMatchObject({ ok: false, error: "deadline_passed" });
  });
});

describe("paiements", () => {
  it("la confirmation d'un paiement est idempotente (webhook rejoué)", async () => {
    const f = await family(0);
    const { paymentId, amount, outcome } = await buyCredits(f.parent.id, 4);
    expect(outcome).toBe("confirmed");
    const again = await rpc<{ outcome: string }>("confirm_credit_purchase", { p_payment: paymentId, p_amount: amount, p_currency: "eur", p_provider_payment_id: "pi_replay", p_method: "card:visa" });
    expect(again.outcome).toBe("already_confirmed");
    expect(await balance(f.parent.id)).toEqual({ available: 4, reserved: 0 });
  });

  it("un montant différent n'ajoute aucun crédit", async () => {
    const f = await family(0);
    const pay = data(
      await admin.from("payments").insert({ guardian_id: f.parent.id, credits: 4, unit_price_cents: 1200, amount_cents: 4800, provider: "demo", provider_session_id: `mm_${f.parent.id}`, status: "pending" }).select("id").single(),
    );
    const res = await rpc<{ outcome: string }>("confirm_credit_purchase", { p_payment: pay.id, p_amount: 1200, p_currency: "eur", p_provider_payment_id: "pi_x", p_method: "card" });
    expect(res.outcome).toBe("amount_mismatch");
    const b = data(await admin.from("credit_accounts").select("available").eq("guardian_id", f.parent.id).maybeSingle());
    expect(b?.available ?? 0).toBe(0);
  });

  it("un crédit (1 h) coûte 15 €, 13,50 € en pack de 10 et 12 € en pack de 20", async () => {
    const s = data(await admin.from("app_settings").select("credit_price_cents, credit_packs, course_minutes").single());
    expect(s.credit_price_cents).toBe(1500);
    expect(s.course_minutes).toBe(120);
    expect(s.credit_packs).toEqual([
      { credits: 2, unit_price_cents: 1500 },
      { credits: 10, unit_price_cents: 1350 },
      { credits: 20, unit_price_cents: 1200 },
    ]);
  });
});

describe("isolation des données (RLS)", () => {
  it("un parent ne voit ni les enfants, ni le solde, ni les paiements d'une autre famille", async () => {
    const a = await family(2);
    const b = await family(3);
    const asA = await signIn(a.parent.email);
    const kids = data(await asA.from("children").select("id"));
    expect(kids.map((k) => k.id)).toEqual([a.childId]);
    expect(data(await asA.from("children").select("id").eq("id", b.childId))).toEqual([]);
    expect(data(await asA.from("credit_accounts").select("guardian_id")).map((x) => x.guardian_id)).toEqual([a.parent.id]);
    expect(data(await asA.from("payments").select("guardian_id")).every((p) => p.guardian_id === a.parent.id)).toBe(true);
  });

  it("un parent ne peut pas s'ajouter des crédits ni appeler les fonctions métier", async () => {
    const a = await family(0);
    const asA = await signIn(a.parent.email);
    const upd = await asA.from("credit_accounts").update({ available: 99 }).eq("guardian_id", a.parent.id).select();
    expect(upd.error || (upd.data ?? []).length === 0).toBeTruthy();
    const call = await (asA.rpc as unknown as (f: string, x: object) => Promise<{ error: unknown }>)("admin_adjust_credits", { p_guardian: a.parent.id, p_delta: 50, p_note: "x", p_actor: a.parent.id });
    expect(call.error).toBeTruthy();
    expect((await balance(a.parent.id)).available).toBe(0);
  });

  it("un compte connecté ne peut pas connaître le rôle d'un autre compte dans un cours", async () => {
    const a = await family(0);
    const course = await openCourse(teacher.id);
    const asA = await signIn(a.parent.email);
    const call = asA.rpc.bind(asA) as unknown as (f: string, x: object) => Promise<{ data: unknown; error: unknown }>;
    expect((await call("course_access_role", { p_course: course, p_user: teacher.id })).error).toBeTruthy();
    const mine = await call("my_course_role", { p_course: course });
    expect(mine.error).toBeNull();
    expect(mine.data).toBeNull();
  });

  it("un élève ne voit que sa propre fiche", async () => {
    const a = await family(C, { studentAccount: true });
    const b = await family(1);
    const asStudent = await signIn(a.student!.email);
    const kids = data(await asStudent.from("children").select("id"));
    expect(kids.map((k) => k.id)).toEqual([a.childId]);
    expect(data(await asStudent.from("children").select("id").eq("id", b.childId))).toEqual([]);
  });

  it("les justificatifs des professeurs ne sont pas lisibles par une famille", async () => {
    const a = await family(0);
    const asA = await signIn(a.parent.email);
    expect(data(await asA.from("teacher_documents").select("id").eq("teacher_id", teacher.id))).toEqual([]);
  });
});

describe("salle de cours et lien Teams", () => {
  it("le lien Teams n'est donné qu'aux élèves confirmés, et seulement 15 min avant", async () => {
    const families = await Promise.all([1, 2, 3, 4].map(() => family(C, { studentAccount: true })));
    const outsider = await family(C, { studentAccount: true });
    const course = await openCourse(teacher.id);
    for (const f of families) {
      const r = await requestCourse(course, f.childId, f.parent.id);
      await decide(r.request_id!, teacher.id, true);
    }
    // Seul un lien Microsoft Teams est accepté.
    expect(await rpc("set_course_teams_url", { p_course: course, p_actor: teacher.id, p_url: "https://zoom.us/j/123" })).toMatchObject({ ok: false, error: "invalid_url" });
    expect(await rpc("set_course_teams_url", { p_course: course, p_actor: teacher.id, p_url: "https://teams.microsoft.com/l/meetup-join/integration-test" })).toMatchObject({ ok: true });

    const asStudent = await signIn(families[0].student!.email);
    const early = data(await asStudent.rpc("get_course_join", { p_course: course })) as { allowed: boolean; open: boolean; teams_url: string | null };
    expect(early).toMatchObject({ allowed: true, open: false, teams_url: null });

    const asOutsider = await signIn(outsider.student!.email);
    expect(data(await asOutsider.rpc("get_course_join", { p_course: course }))).toEqual({ allowed: false });

    // On déplace le cours à maintenant + 10 min : la salle est ouverte.
    const start = Date.now() + 10 * 60_000;
    data(await admin.from("courses").update({ starts_at: new Date(start).toISOString(), ends_at: new Date(start + 7200_000).toISOString(), deadline_at: new Date(start - 86400_000).toISOString() }).eq("id", course));
    const now = data(await asStudent.rpc("get_course_join", { p_course: course })) as { open: boolean; teams_url: string | null };
    expect(now.open).toBe(true);
    expect(now.teams_url).toBe("https://teams.microsoft.com/l/meetup-join/integration-test");

    // Tableau : un élève sans la main ne peut pas écrire ; un inconnu non plus.
    const stroke = { type: "add", item: { kind: "stroke", data: { c: "#000", w: 3, p: [0, 0, 10, 10] } } };
    expect((await asStudent.rpc("board_apply", { p_course: course, p_op: stroke as never })).error).toBeTruthy();
    expect((await asOutsider.rpc("board_apply", { p_course: course, p_op: stroke as never })).error).toBeTruthy();
    const asTeacher = await signIn(teacher.email);
    expect((await asTeacher.rpc("board_apply", { p_course: course, p_op: stroke as never })).error).toBeNull();
  });
});
