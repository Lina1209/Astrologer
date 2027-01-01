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
  await expect(result).toContainText("Символические оценки");
  await expect(reportHeading.locator("xpath=following-sibling::div[contains(@class,'cards')][1]")).toContainText("Кандидаты");

  const reportTable = result.locator("table").filter({ has: result.locator("th:text-is('Статус даты')") }).first();
  await expect(reportTable.locator("tbody tr")).toHaveCount(120);
  await expect(reportTable).toContainText("Классическая converse");
  await expect(result.locator("svg").filter({ has: result.locator("title", { hasText: "Карта направленных дуг" }) })).toHaveCount(0);
  await expect(result).toContainText("Адресное пояснение");
  expect(pageErrors).toEqual([]);
});
