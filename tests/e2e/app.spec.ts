import { test, expect } from "@playwright/test";

test("home renders and supports ES/EN and dark mode toggles", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Comuna")).toBeVisible();

  // Switch language to EN
  await page.getByRole("button", { name: /idioma|language/i }).click();
  await expect(page.getByText("EN")).toBeVisible();

  // Toggle dark mode
  await page.getByRole("button", { name: /dark mode|modo oscuro/i }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("login page displays form and demo credentials hint", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByText("victor@comuna.dev")).toBeVisible();
});
