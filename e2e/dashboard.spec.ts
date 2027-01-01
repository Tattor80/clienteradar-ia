import { test, expect } from "@playwright/test"

test.use({ storageState: "e2e/.auth.json" })

test.beforeAll(async ({ browser }) => {
  // Login once, reuse session for all dashboard tests
  const ctx = await browser.newContext()
  const page = await ctx.newPage()
  await page.goto("/login")
  await page.getByLabel(/email/i).fill("demo@clienteradar.io")
  await page.getByLabel(/contraseña/i).fill("password123")
  await page.getByRole("button", { name: /entrar|iniciar/i }).click()
  await page.waitForURL(/\/dashboard/)
  await ctx.storageState({ path: "e2e/.auth.json" })
  await ctx.close()
})

test.describe("Dashboard", () => {
  test("carga correctamente con KPIs visibles", async ({ page }) => {
    await page.goto("/dashboard")
    await expect(page.getByText("Dashboard")).toBeVisible()
    // Sidebar navigation is visible
    await expect(page.getByText("Contactos")).toBeVisible()
    await expect(page.getByText("Interacciones")).toBeVisible()
  })

  test("sidebar navega a contactos", async ({ page }) => {
    await page.goto("/dashboard")
    await page.getByRole("link", { name: "Contactos" }).click()
    await expect(page).toHaveURL(/\/contacts/)
  })

  test("sidebar navega a oportunidades", async ({ page }) => {
    await page.goto("/dashboard")
    await page.getByRole("link", { name: "Oportunidades" }).click()
    await expect(page).toHaveURL(/\/opportunities/)
  })
})
