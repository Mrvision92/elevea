import { expect, test } from "@playwright/test";
import { DEMO_PASSWORDS } from "../src/config/demo";

async function login(page: import("@playwright/test").Page, email: string, password: string) {
  await page.goto("/connexion");
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/connexion"));
}

test("visiteur : les espaces privés renvoient vers la connexion", async ({ page }) => {
  for (const path of ["/parent", "/eleve", "/prof", "/admin"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/connexion/);
  }
});

test("parent : pas d'accès à l'administration ni à l'espace prof", async ({ page }) => {
  await login(page, "famille.lambert@elevea.test", DEMO_PASSWORDS.parent);
  for (const path of ["/admin", "/prof"]) {
    await page.goto(path);
    await expect(page).not.toHaveURL(new RegExp(`${path}$`));
  }
});

test("parent hors du groupe : la salle de cours et le lien Teams restent fermés", async ({ page, request }) => {
  await page.goto("/demo");
  const live = page.locator("a[href^='/classe/']");
  test.skip((await live.count()) === 0, "pas de cours en direct : lancer npm run demo:live");
  const href = await live.first().getAttribute("href");
  await login(page, "famille.lambert@elevea.test", DEMO_PASSWORDS.parent);
  await page.goto(href!);
  await expect(page.getByText("réservée au professeur et aux 4 élèves confirmés")).toBeVisible();
  await expect(page.getByRole("link", { name: "Rejoindre sur Teams" })).toHaveCount(0);
  const teams = await page.request.get(`${href}/teams`, { maxRedirects: 0 });
  expect(teams.headers()["location"] ?? "").not.toContain("teams.microsoft.com");
  void request;
});
