import { test, expect } from "@playwright/test";

test("production browser loads Swiss Ephemeris WASM and builds a natal chart", async ({ page }) => {
  const pageErrors = [];
  const consoleErrors = [];
  const wasmResponses = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("response", response => {
    if (response.url().includes(".wasm")) {
      wasmResponses.push({ status: response.status(), url: response.url() });
    }
  });

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Астролог" })).toBeVisible();

  // Manual coordinates and IANA timezone keep this test independent of
  // third-party geocoding and timezone lookup services.
  await page.locator("#person").fill("Browser smoke test");
  await page.locator("#birthDate").fill("2000-01-15");
  await page.locator("#birthTime").fill("12:00");
  await page.locator("#birthPlace").evaluate(element => element.removeAttribute("required"));
  await page.locator("#latitude").fill("50.41");
  await page.locator("#longitude").fill("80.23");
  await page.locator("#timezone").fill("Asia/Almaty");
  await page.locator("#chartForm button[type='submit']").click();

  const result = page.locator("#result");
  await expect(result.locator("h2").first()).toContainText("Натальная карта");
  await expect(result).toContainText("Swiss Ephemeris 3.02.00");
  await expect(result.locator("svg").first()).toBeVisible();
  await expect(result).toContainText("Куспиды домов");

  expect(wasmResponses.some(response => response.status === 200)).toBe(true);
  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
