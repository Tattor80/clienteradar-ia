import { test, expect } from "@playwright/test"

test.use({ storageState: "e2e/.auth.json" })

test.describe("Contactos", () => {
  test("lista de contactos se carga", async ({ page }) => {
    await page.goto("/contacts")
    await expect(page.getByText("Contactos")).toBeVisible()
    // Either shows contacts or the empty state
    const hasContacts = await page.getByRole("table").isVisible().catch(() => false)
    const hasEmpty = await page.getByText(/primer contacto|aún no hay/i).isVisible().catch(() => false)
    expect(hasContacts || hasEmpty).toBe(true)
  })

  test("botón nuevo contacto abre formulario", async ({ page }) => {
    await page.goto("/contacts")
    await page.getByRole("button", { name: /nuevo|contacto/i }).first().click()
    await expect(page.getByRole("dialog")).toBeVisible()
    await expect(page.getByLabel(/nombre/i)).toBeVisible()
  })

  test("crear contacto nuevo aparece en la lista", async ({ page }) => {
    const name = `Test E2E ${Date.now()}`
    await page.goto("/contacts")
    await page.getByRole("button", { name: /nuevo|contacto/i }).first().click()
    await page.getByLabel(/nombre/i).fill(name)
    await page.getByRole("button", { name: /guardar|crear/i }).click()
    await expect(page.getByText(name)).toBeVisible({ timeout: 5000 })
  })
})
