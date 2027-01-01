import { test, expect } from "@playwright/test";

test("Placidus directions view renders integrated semi-arc mundane aspect report", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Астролог" })).toBeVisible();
  await expect.poll(() => page.locator("html").getAttribute("data-app-ready"), { timeout: 15_000 }).toBe("true");

  await page.locator("#person").fill("Контроль интеграции мунданных аспектных дирекций");
  await page.locator("#birthDate").fill("2000-01-15");
  await page.locator("#birthTime").fill("12:00");
  await page.locator("#birthPlace").fill("Семей, Казахстан");
  await page.locator("#latitude").fill("50.41");
  await page.locator("#longitude").fill("80.23");
  await page.locator("#timezone").fill("Asia/Almaty");
  await page.locator("#houseSystem").selectOption("placidus");
  await page.locator('[data-mode="directions"]').click();
  await expect(page.locator("#directionsFields")).toContainText("отдельном отчёте мунданных аспектных дирекций Placidus");

  const formState = await page.locator("#chartForm").evaluate(form => ({
    valid: form.checkValidity(),
    invalid: [...form.querySelectorAll(":invalid")].map(element => element.id)
  }));
  expect(formState.valid, JSON.stringify(formState)).toBe(true);
  expect(formState.invalid).toEqual([]);

  await page.locator("#chartForm button[type='submit']").click();
  const result = page.locator("#result");
  await expect(result.locator("h2").first()).toContainText("Первичные дирекции");
  const reportHeading = result.getByRole("heading", { name: "Мунданные аспектные дирекции Placidus · объединённый отчёт" });
  await expect(reportHeading).toBeVisible();
  await expect(result).toContainText("Экваториальные координаты получены из натальных долгот");
  await expect(result).toContainText(/символическими оценками/i);
  await expect(reportHeading.locator("xpath=following-sibling::div[contains(@class,'cards')][1]")).toContainText("Кандидаты");

  // Match the report table by its own text; a locator rooted at #result cannot be
  // used as the descendant predicate of another #result-scoped locator.
  const reportTable = result.locator("table").filter({ hasText: "Статус даты" }).first();
  await expect(reportTable.locator("tbody tr")).toHaveCount(120);
  await expect(reportTable).toContainText("Классическая converse");
  await expect(result.locator(".direction-arc-chart svg[role=\"img\"][aria-label=\"Мунданные аспектные дирекции Placidus — диагностическая карта\"]")).toHaveCount(1);
  await expect(result).toContainText("адресные пояснения");

  // The extended catalogue must use only points actually returned by the ephemeris.
  await page.locator("#semiArcPointCatalog").selectOption("all");
  await page.locator("#chartForm button[type='submit']").click();
  await expect(result).toContainText("Каталог: Все рассчитанные эфемеридные точки");
  const catalogSummary = await result.locator("p.hint").filter({ hasText: "включено точек:" }).first().textContent();
  const includedCount = Number(catalogSummary.match(/включено точек: (\d+)/)?.[1]);
  expect(includedCount).toBeGreaterThan(7);
  await expect(result).toContainText("Углы и куспиды домов в этот каталог не подмешиваются");
  expect(pageErrors).toEqual([]);
});
