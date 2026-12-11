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
 * Boutique : sans compte, on remplit le panier ; le parent se connecte, annule une
 * première fois (panier intact), puis paie les deux guides en un seul paiement
 * simulé. Ils apparaissent dans son espace et dans celui de son enfant.
 */
test("boutique : panier de deux guides, annulation puis paiement, accès parent et élève", async ({ page }) => {
  const fam = await family(0, { studentAccount: true });
  await page.context().clearCookies();

  // Visiteur : ajout au panier, l'en-tête affiche le nombre de produits.
  await page.goto("/boutique/les-fractions-sans-paniquer");
  await page.getByRole("button", { name: "Ajouter au panier" }).click();
  await expect(page.getByText("Dans votre panier")).toBeVisible();
  await page.goto("/boutique/preparer-le-ceb");
  await page.getByRole("button", { name: "Ajouter au panier" }).click();
  await expect(page.getByRole("link", { name: "Voir le panier · 2" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Panier, 2 produits" })).toBeVisible();

  await page.goto("/panier");
  await expect(page.getByRole("list", { name: "Produits du panier" }).getByRole("listitem")).toHaveCount(2);
  await expect(page.getByText("9,98 €").first()).toBeVisible();
  await page.getByRole("link", { name: "Se connecter pour payer" }).click();
  await page.waitForURL(/\/connexion/);
  await page.fill("#email", fam.parent.email);
  await page.fill("#password", PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(/\/panier$/);

  // Annuler sur la page de paiement : rien n'est débité, le panier revient tel quel.
  await page.getByRole("button", { name: "Payer 9,98 €" }).click();
  await page.waitForURL(/\/paiement\/demo\//);
  await expect(page.getByText("Boutique · 2 produits")).toBeVisible();
  await page.getByRole("button", { name: "Annuler" }).click();
  await page.waitForURL(/\/panier\?annule=1/);
  await expect(page.getByText("Votre panier est intact.")).toBeVisible();
  await expect(page.getByRole("list", { name: "Produits du panier" }).getByRole("listitem")).toHaveCount(2);

  // Paiement : un seul paiement pour les deux guides, le panier est vidé.
  await page.getByRole("button", { name: "Payer 9,98 €" }).click();
  await page.waitForURL(/\/paiement\/demo\//);
  await page.getByText("Bancontact", { exact: true }).click();
  await page.getByRole("button", { name: /^Payer/ }).click();
  await page.waitForURL(/\/parent\/guides\?paiement=/);
  await expect(page.getByRole("status").filter({ hasText: "Merci, c'est prêt" })).toContainText("sont disponibles");
  await expect(page.getByRole("link", { name: /^Panier,/ })).toHaveCount(0);

  await page.getByRole("link", { name: /Les fractions sans paniquer/ }).first().click();
  await page.waitForURL(/\/parent\/guides\/les-fractions-sans-paniquer/);
  const pdf = await page.request.get("/guides/les-fractions-sans-paniquer/fichier?telecharger=1");
  expect(pdf.ok()).toBe(true);
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");

  // Déjà acheté : plus de bouton d'ajout au panier.
  await page.goto("/boutique/les-fractions-sans-paniquer");
  await expect(page.getByText("Votre famille a déjà le guide.")).toBeVisible();

  // Panier rempli avant la connexion avec un guide que la famille a déjà : seul le
  // reste part au paiement, et le guide déjà acheté quitte le panier.
  await page.context().clearCookies();
  await page.goto("/boutique/les-fractions-sans-paniquer");
  await page.getByRole("button", { name: "Ajouter au panier" }).click();
  await expect(page.getByText("Dans votre panier")).toBeVisible();
  await page.goto("/boutique/organiser-son-blocus");
  await page.getByRole("button", { name: "Ajouter au panier" }).click();
  await expect(page.getByText("Dans votre panier")).toBeVisible();
  await page.goto("/panier");
  await page.getByRole("link", { name: "Se connecter pour payer" }).click();
  await page.waitForURL(/\/connexion/);
  await page.fill("#email", fam.parent.email);
  await page.fill("#password", PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(/\/panier$/);
  await expect(page.getByText("Déjà dans vos guides")).toBeVisible();
  await page.getByRole("button", { name: "Payer 7,99 €" }).click();
  await page.waitForURL(/\/paiement\/demo\//);
  await expect(page.getByText("Boutique · 1 produit")).toBeVisible();
  await page.getByRole("button", { name: "Annuler" }).click();
  await page.waitForURL(/\/panier\?annule=1/);
  await expect(page.getByRole("list", { name: "Produits du panier" }).getByRole("listitem")).toHaveCount(1);
  await expect(page.getByText("Déjà dans vos guides")).toHaveCount(0);

  // L'élève le retrouve dans son espace.
  await signIn(page, fam.student!.email, /\/eleve/);
  await page.goto("/eleve/guides");
  await page.getByRole("link", { name: /Les fractions sans paniquer/ }).first().click();
  await expect(page.getByRole("link", { name: "Lire le guide" })).toBeVisible();

  // Un guide non acheté reste fermé.
  const other = await page.request.get("/guides/organiser-son-blocus/fichier", { maxRedirects: 0 });
  expect(other.status()).toBe(404);
});
