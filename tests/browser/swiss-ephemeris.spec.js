import { test, expect } from "@playwright/test";

test("production browser loads Swiss Ephemeris WASM and builds a natal chart", async ({ page }) => {
  const pageErrors = [];
  const consoleErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });

  // The application module graph initializes the Swiss WASM engine at startup.
  const wasmResponsePromise = page.waitForResponse(
    response => response.url().includes(".wasm"),
    { timeout: 15_000 }
  );

  await page.goto("/", { waitUntil: "commit", timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "Астролог" })).toBeVisible();
  await page.waitForLoadState("load", { timeout: 10_000 });
  await expect.poll(() => page.locator("html").getAttribute("data-app-ready"), { timeout: 10_000 }).toBe("true");

  // Manual coordinates and IANA timezone keep this test independent of
  // third-party geocoding and timezone lookup services.
  await page.locator("#person").fill("Browser smoke test");
  await page.locator("#birthDate").fill("2000-01-15");
  await page.locator("#birthTime").fill("12:00");
  await page.locator("#birthPlace").evaluate(element => element.removeAttribute("required"));
  await page.locator("#latitude").fill("50.41");
  await page.locator("#longitude").fill("80.23");
  await page.locator("#houseSystem").selectOption("placidus");
  await page.locator("#timezone").evaluate(element => {
    element.value = "Asia/Almaty";
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
  });

  expect(pageErrors, "uncaught browser errors before submit").toEqual([]);
  expect(consoleErrors, "browser console errors before submit").toEqual([]);

  const formState = await page.locator("#chartForm").evaluate(form => ({
    valid: form.checkValidity(),
    invalidFields: [...form.querySelectorAll(":invalid")].map(element => ({
      id: element.id,
      value: element.value,
      required: element.required,
      hidden: Boolean(element.closest(".hidden"))
    }))
  }));
  expect(formState.valid, JSON.stringify(formState)).toBe(true);
  expect(formState.invalidFields, JSON.stringify(formState.invalidFields)).toEqual([]);
  await page.locator("#chartForm").evaluate(form => {
    form.addEventListener("submit", () => { window.__smokeSubmitted = true; }, { once: true });
  });

  await page.locator("#chartForm button[type='submit']").click();
  await expect.poll(() => page.evaluate(() => window.__smokeSubmitted === true), { timeout: 10_000 }).toBe(true);
  const wasmResponse = await wasmResponsePromise;
  expect(wasmResponse.status()).toBe(200);
  const wasmBytes = await wasmResponse.body();
  expect(Array.from(wasmBytes.slice(0, 4))).toEqual([0, 97, 115, 109]);

  const result = page.locator("#result");
  await expect(result.locator("h2").first()).toContainText("Натальная карта");
  await expect(result).toContainText("Swiss Ephemeris 3.02.00");
  await expect(result).toContainText("1200–2400 CE");
  await expect(result).toContainText("тропический");
  await expect(result).toContainText("Placidus");
  await expect(result.locator("svg").first()).toBeVisible();
  await expect(result).toContainText("Куспиды домов");
  await expect(result).toContainText("Паспорт расчёта");
  await expect(result).toContainText("Swiss Ephemeris DE441-derived built-in data");
  
  // Each calculation mode must disclose the same engine and data provenance.
  await page.locator('[data-mode="synastry"]').click();
  await page.locator("#personB").fill("Second browser smoke chart");
  await page.locator("#birthDateB").fill("1998-06-20");
  await page.locator("#birthTimeB").fill("08:30");
  await page.locator("#birthPlaceB").fill("Семей, Казахстан");
  await page.locator("#latitudeB").fill("50.41");
  await page.locator("#longitudeB").fill("80.23");
  await page.locator("#timezoneB").fill("Asia/Almaty");
  await page.locator("#chartForm button[type='submit']").click();
  await expect(result.locator("h2").first()).toContainText("Синастрия");
  await expect(result).toContainText("Карта 2:");
  await expect(result).toContainText("Паспорт расчёта");

  await page.locator('[data-mode="transits"]').click();
  await page.locator("#transitDateTime").fill("2000-02-01T12:00");
  await page.locator("#transitOffset").fill("Asia/Almaty");
  await page.locator("#chartForm button[type='submit']").click();
  await expect(result.locator("h2").first()).toContainText("Транзиты");
  await expect(result).toContainText("Паспорт расчёта");

  await page.locator('[data-mode="progressions"]').click();
  await page.locator("#progressedDateTime").fill("2000-02-01T12:00");
  await page.locator("#progressedTimezone").fill("Asia/Almaty");
  await page.locator("#chartForm button[type='submit']").click();
  await expect(result.locator("h2").first()).toContainText("Вторичные прогрессии");
  await expect(result).toContainText("Паспорт расчёта");

  await page.locator('[data-mode="directions"]').click();
  await page.locator("#chartForm button[type='submit']").click();
  await expect(result.locator("h2").first()).toContainText("Первичные дирекции");
  await expect(result).toContainText("Паспорт расчёта");

  await page.locator('[data-mode="returns"]').click();
  await page.locator("#returnYear").fill("2001");
  await page.locator("#returnTargetDateTime").fill("2001-01-15T12:00");
  await page.locator("#returnTimezone").fill("Asia/Almaty");
  await page.locator("#chartForm button[type='submit']").click();
  await expect(result.locator("h2").first()).toContainText("Соляр, лунар");
  await expect(result).toContainText("Паспорт расчёта");

  await page.locator('[data-mode="moment"]').click();
  await page.locator("#chartForm button[type='submit']").click();
  await expect(result.locator("h2").first()).toContainText("Карта выбранного момента");
  await expect(result).toContainText("Паспорт расчёта");

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
