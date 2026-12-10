import type { Page } from "@playwright/test";

/** Choisir une option dans une liste déroulante maison (<Select> → <Picker>). */
export async function pick(page: Page, id: string, label: string) {
  await page.locator(`#${id}`).click();
  await page.getByRole("option", { name: label, exact: true }).click();
}
