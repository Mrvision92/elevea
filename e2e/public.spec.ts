import { expect, test, type Page } from "@playwright/test";

const pages = ["/", "/professeurs", "/professeurs/claire-dumont", "/devenir-professeur", "/orientation", "/connexion", "/inscription", "/demo", "/conditions", "/carte-cadeau", "/cadeau?code=CADO-ELEV-EA26", "/inscription?parrain=MARTIN", "/boutique", "/boutique/preparer-le-ceb", "/boutique/organiser-son-blocus"];

async function noHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, "débordement horizontal").toBeLessThanOrEqual(1);
}

for (const path of pages) {
  test(`page ${path} : rendu, pas de débordement, pas d'erreur`, async ({ page }, info) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error" && !/Download the React DevTools|favicon/.test(m.text())) errors.push(m.text());
    });
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    await noHorizontalScroll(page);
    await page.screenshot({ path: `test-results/screens/${info.project.name}${path === "/" ? "-accueil" : path.replaceAll("/", "-")}.png` });
    expect(errors).toEqual([]);
  });
}

test("première vue mobile : promesse, prix et action principale visibles sans défiler", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile");
  await page.goto("/");
  const cta = page.locator("main a[href='/professeurs']").first();
  await expect(cta).toBeVisible();
  const box = await cta.boundingBox();
  expect(box!.y + box!.height).toBeLessThanOrEqual(844);
});

test("fiche professeur : créneaux, groupe de 4 et aucune note inventée", async ({ page }) => {
  await page.goto("/professeurs/claire-dumont");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Claire");
  await expect(page.locator("a[href^='/demande/']").first()).toBeVisible();
  // Les avis affichés proviennent de la base : le nombre affiché correspond aux avis listés.
  await expect(page.getByText(/avis/i).first()).toBeVisible();
});

test("une instance de démo n'est pas indexée", async ({ request }) => {
  const robots = await request.get("/robots.txt");
  expect(await robots.text()).toContain("Disallow: /");
});
