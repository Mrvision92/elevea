import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { admin, balance, buyCredits, createUser, PASSWORD } from "../tests/integration/fixtures";

async function signIn(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/connexion");
  await page.fill("#email", email);
  await page.fill("#password", PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(/\/parent/);
}

/**
 * Carte cadeau : un parent offre une carte de 6 crédits (paiement simulé),
 * une autre famille l'ajoute à son solde avec le code reçu.
 */
test("carte cadeau : offrir, puis utiliser dans une autre famille", async ({ page }) => {
  const buyer = await createUser("parent", "Offrant");
  const receiver = await createUser("parent", "Receveur");

  await signIn(page, buyer.email);
  await page.goto("/parent/cadeaux");
  await page.locator("label").filter({ has: page.locator("input[name=credits][value='6']") }).click();
  await page.fill("#recipient", "Zoé");
  await page.fill("#message", "Bon courage pour les examens !");
  await page.getByRole("button", { name: /Payer 90 € · carte de 6 crédits/ }).click();
  await page.waitForURL(/\/paiement\/demo\//);
  await expect(page.getByText(/Carte cadeau · 6 crédits/)).toBeVisible();
  await page.getByText("Bancontact", { exact: true }).click();
  await page.getByRole("button", { name: /^Payer/ }).click();
  await page.waitForURL(/\/parent\/cadeaux\?paiement=/);
  await expect(page.getByRole("status").filter({ hasText: "Votre carte cadeau est prête" })).toBeVisible();
  // L'acheteur ne reçoit pas les crédits : il les offre.
  expect(await balance(buyer.id)).toEqual({ available: 0, reserved: 0 });

  const { data: card } = await admin.from("gift_cards").select("code").eq("purchaser_id", buyer.id).single();
  await expect(page.getByText(card!.code)).toBeVisible();

  // Lien reçu par la famille : aperçu de la carte, puis ajout au solde.
  await signIn(page, receiver.email);
  await page.goto(`/cadeau?code=${card!.code}`);
  await expect(page.getByRole("heading", { name: "Zoé, une carte cadeau pour toi" })).toBeVisible();
  await page.getByRole("button", { name: "Ajouter à mon solde" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Carte cadeau utilisée" })).toBeVisible();
  expect(await balance(receiver.id)).toEqual({ available: 6, reserved: 0 });

  // Deuxième essai : refusé.
  await page.goto(`/cadeau?code=${card!.code}`);
  await expect(page.getByText("Cette carte cadeau a déjà été utilisée.").first()).toBeVisible();
});

/**
 * Parrainage : inscription par le lien d'un parent, puis premier pack de 10 crédits :
 * le parrain reçoit 1 crédit.
 */
test("parrainage : lien, inscription, 1 crédit pour le parrain au premier pack de 10", async ({ page }) => {
  const sponsor = await createUser("parent", "Parrain");
  const { data: p } = await admin.from("profiles").select("referral_code").eq("id", sponsor.id).single();
  const code = p!.referral_code!;

  await page.goto(`/p/${code}`);
  await page.waitForURL(new RegExp(`/inscription\\?parrain=${code}`));
  await expect(page.getByText("vous recommande Elevea")).toBeVisible();

  const email = `parent-${randomUUID().slice(0, 8)}@integration.test`;
  await page.fill("#first_name", "Filleul");
  await page.fill("#last_name", "Integration");
  await page.fill("#email", email);
  await page.fill("#password", PASSWORD);
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await page.waitForURL(/\/verifier-email/);

  const { data: user } = await admin.from("profiles").select("id").eq("email", email).single();
  const { data: link } = await admin.from("referrals").select("referrer_id").eq("referred_id", user!.id).single();
  expect(link!.referrer_id).toBe(sponsor.id);

  await buyCredits(user!.id, 10);
  expect(await balance(sponsor.id)).toEqual({ available: 1, reserved: 0 });
});
