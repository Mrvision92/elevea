import { expect, test } from "@playwright/test";
import { admin, balance, createUser, PASSWORD, rpc } from "../tests/integration/fixtures";
import { pick } from "./helpers";

/**
 * Parcours parent complet avec un compte neuf :
 * ajout d'un enfant → achat de 10 crédits (paiement simulé Bancontact) →
 * recherche → fiche prof → demande de créneau → 2 crédits réservés (cours de 2 h).
 */
test("parent : enfant, crédits, recherche et demande de créneau", async ({ page }) => {
  const parent = await createUser("parent", "Camille");
  let requestId: string | null = null;
  try {
    await page.goto("/connexion");
    await page.fill("#email", parent.email);
    await page.fill("#password", PASSWORD);
    await page.getByRole("button", { name: "Se connecter" }).click();
    await page.waitForURL(/\/parent/);

    // 1. Enfant
    await page.goto("/parent/enfants");
    await page.fill("#first_name", "Zoé");
    await pick(page, "level_id", "2e secondaire");
    await pick(page, "community", "Francophone");
    await pick(page, "region_id", "Namur");
    await page.getByRole("button", { name: "Ajouter" }).click();
    await expect(page.getByText("Zoé").first()).toBeVisible();

    // 2. Crédits : pack de 10 crédits à 13,50 € l'heure (135 €) par le paiement simulé
    await page.goto("/parent/credits");
    await page.locator("label").filter({ has: page.locator("input[name=credits][value='10']") }).click();
    await page.getByRole("button", { name: /Payer 135/ }).click();
    await page.waitForURL(/\/paiement\/demo\//);
    await page.getByText("Bancontact", { exact: true }).click();
    await page.getByRole("button", { name: /^Payer/ }).click();
    await page.waitForURL(/\/parent\/credits\/retour/);
    await expect(page.getByText(/10 crédits/).first()).toBeVisible();
    expect(await balance(parent.id)).toEqual({ available: 10, reserved: 0 });

    // 3. Recherche : maths, 2e secondaire
    await page.goto("/professeurs?cote=fr&niveau=2s&matiere=fr-s-mathematiques");
    await expect(page.getByRole("heading", { name: /Claire/ }).first()).toBeVisible();
    await page.getByRole("link", { name: /Claire D\./ }).first().click();
    await page.waitForURL(/\/professeurs\/claire-dumont/);

    // 4. Créneau → demande
    await page.locator("a[href^='/demande/']").first().click();
    await page.waitForURL(/\/demande\//);
    await page.getByRole("button", { name: "Envoyer la demande" }).click();
    await page.waitForURL(/\/parent\?demande=envoyee/);
    await expect(page.getByRole("status").filter({ hasText: "Demande envoyée" })).toBeVisible();

    // 1 crédit = 1 heure : le cours de 2 h réserve 2 crédits, débités seulement à la validation du groupe.
    expect(await balance(parent.id)).toEqual({ available: 8, reserved: 2 });
    const { data } = await admin.from("course_requests").select("id, status").eq("guardian_id", parent.id);
    expect(data?.map((r) => r.status)).toEqual(["pending"]);
    requestId = data![0].id;
  } finally {
    // Nettoyage : la demande de test est retirée, les crédits libérés.
    if (requestId) await rpc("cancel_request", { p_request: requestId, p_actor: parent.id });
  }
});
