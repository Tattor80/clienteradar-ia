import { test, expect } from "@playwright/test"

const DEMO = { email: "demo@clienteradar.io", password: "password123" }

test.describe("Autenticación", () => {
  test("login válido redirige al dashboard", async ({ page }) => {
    await page.goto("/login")
    await page.getByLabel(/email/i).fill(DEMO.email)
    await page.getByLabel(/contraseña/i).fill(DEMO.password)
    await page.getByRole("button", { name: /entrar|iniciar/i }).click()
    await expect(page).toHaveURL(/\/dashboard/)
    await expect(page.getByText("ClienteRadar IA")).toBeVisible()
  })

  test("login inválido muestra error", async ({ page }) => {
    await page.goto("/login")
    await page.getByLabel(/email/i).fill("noexiste@example.com")
    await page.getByLabel(/contraseña/i).fill("wrongpassword")
    await page.getByRole("button", { name: /entrar|iniciar/i }).click()
    // Should stay on login page
    await expect(page).toHaveURL(/\/login/)
  })

  test("ruta protegida redirige al login sin sesión", async ({ page }) => {
    await page.goto("/dashboard")
    await expect(page).toHaveURL(/\/login/)
  })
})
