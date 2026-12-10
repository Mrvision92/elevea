import { expect, test, type Page } from "@playwright/test";
import { family, PASSWORD } from "../tests/integration/fixtures";

async function signIn(page: Page, email: string, home: RegExp) {
  await page.context().clearCookies();
  await page.goto("/connexion");
  await page.fill("#email", email);
  await page.fill("#password", PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(home);
}

/**
 * Boutique : le parent achète un guide PDF (paiement simulé), il apparaît dans son
 * espace et dans celui de son enfant, avec le fichier téléchargeable.
 */
test("boutique : achat d'un guide, accès parent et élève", async ({ page }) => {
  const fam = await family(0, { studentAccount: true });

  await signIn(page, fam.parent.email, /\/parent/);
  await page.goto("/boutique/les-fractions-sans-paniquer");
  await page.getByRole("button", { name: "Acheter · 4,99 €" }).click();
  await page.waitForURL(/\/paiement\/demo\//);
  await expect(page.getByText(/Guide PDF · Les fractions sans paniquer/)).toBeVisible();
  await page.getByText("Bancontact", { exact: true }).click();
  await page.getByRole("button", { name: /^Payer/ }).click();
  await page.waitForURL(/\/parent\/guides\?paiement=/);
  await expect(page.getByRole("status").filter({ hasText: "Merci, c'est prêt" })).toBeVisible();

  await page.getByRole("link", { name: /Les fractions sans paniquer/ }).first().click();
  await page.waitForURL(/\/parent\/guides\/les-fractions-sans-paniquer/);
  const pdf = await page.request.get("/guides/les-fractions-sans-paniquer/fichier?telecharger=1");
  expect(pdf.ok()).toBe(true);
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");

  // Déjà acheté : plus de bouton d'achat.
  await page.goto("/boutique/les-fractions-sans-paniquer");
  await expect(page.getByText("Votre famille a déjà le guide.")).toBeVisible();

  // L'élève le retrouve dans son espace.
  await signIn(page, fam.student!.email, /\/eleve/);
  await page.goto("/eleve/guides");
  await page.getByRole("link", { name: /Les fractions sans paniquer/ }).first().click();
  await expect(page.getByRole("link", { name: "Lire le guide" })).toBeVisible();

  // Un guide non acheté reste fermé.
  const other = await page.request.get("/guides/preparer-le-ceb/fichier", { maxRedirects: 0 });
  expect(other.status()).toBe(404);
});
