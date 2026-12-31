import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

const wheelInspector = wheel => wheel.locator("xpath=following-sibling::*[1][contains(@class, 'wheel-inspector')]");

async function expectPrimarySunInterpretation(wheel) {
  const sun = wheel.locator('[data-wheel-planet="Солнце"][data-wheel-ring="primary"]');
  await expect(sun).toHaveCount(1);
  await sun.dispatchEvent("click");
  const inspector = wheel.locator("xpath=following-sibling::*[1][contains(@class, 'wheel-inspector')]");
  await expect(inspector).toContainText("Солнце");
  await expect(inspector).toContainText("Традиционные достоинства");
  await expect(inspector).toContainText("Цепочка диспозиторов");
  await expect(inspector).toContainText("Рецепции");
  await inspector.evaluate(element => element.remove());
}

async function expectWheelMarkerMatchesTable(chart, table, planet, longitudeColumn, precision) {
  const row = table.locator("tbody tr").filter({ hasText: planet }).first();
  await expect(row).toHaveCount(1);
  const displayed = Number.parseFloat((await row.locator("td").nth(longitudeColumn).textContent()).replace(",", "."));
  const marker = chart.locator('[data-wheel-planet="'+planet+'"][data-wheel-ring="primary"]');
  await expect(marker).toHaveCount(1);
  const plotted = Number(await marker.getAttribute("data-wheel-longitude"));
  expect(plotted).toBeCloseTo(displayed, precision);
}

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
  const pholusFileResponsePromise = page.waitForResponse(
    response => response.url().endsWith("/ephe/ast5/se05145.se1"),
    { timeout: 15_000 }
  );

  await page.goto("/", { waitUntil: "commit", timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "Астролог" })).toBeVisible();
  await page.waitForLoadState("load", { timeout: 10_000 });
  await expect.poll(() => page.locator("html").getAttribute("data-app-ready"), { timeout: 10_000 }).toBe("true");
  await expect(page.getByRole("heading", { name: "Эталон GERMES 2.43" })).toBeVisible();
  // Synthetic UI-only fixture. These values are NOT a real GERMES export and must never count as an accuracy benchmark.
  const syntheticReferenceFixture = {
    schemaVersion: 1,
    reference: { software: "GERMES", version: "2.43", sourceFile: "SYNTHETIC_TEST_FIXTURE_NOT_A_GERMES_EXPORT.json", capturedAt: "2026-12-29T00:00:00Z", notes: "SYNTHETIC TEST DATA ONLY. Not measured in GERMES 2.43. Used only to test the importer UI; must never be used as an accuracy benchmark." },
    settings: { dateLocal: "2000-01-15", timeLocal: "12:00:00", timeZone: "Asia/Almaty", utcOffset: "+06:00", daylightSaving: false, latitudeDeg: 50.41, longitudeDeg: 80.23, zodiac: "tropical", ayanamsha: "none", center: "geocentric", houseSystem: "P", nodeType: "mean", apogeeType: "mean", deltaTSource: "Swiss Ephemeris" },
    epochs: { jdUT: null, jdTT: null },
    positions: { Sun: { longitudeDeg: 294.5, latitudeDeg: 0, longitudeSpeedDegPerDay: 1.018 } },
    angles: { ascendantDeg: 36.8, midheavenDeg: 276.1, vertexDeg: null, armcDeg: null, houseCuspsDeg: [] }
  };
  await page.locator("#germesReferenceFile").setInputFiles({
    name: "synthetic-test-fixture-not-a-germes-export.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(syntheticReferenceFixture))
  });
  await expect(page.locator("#germesReferenceStatus")).toContainText("Файл принят по формату (заявлен как GERMES 2.43)");
  await expect(page.locator("#germesReferenceStatus")).toContainText("SYNTHETIC_TEST_FIXTURE_NOT_A_GERMES_EXPORT");
  await expect(page.locator("#germesReferenceDetails")).toContainText("SYNTHETIC TEST DATA ONLY");
  await expect(page.locator("#germesReferenceDetails")).toContainText("Sun");
  await expect(page.locator("#germesReferenceDetails")).toContainText("294.50000000");
  await page.locator("#germesTabularFile").setInputFiles({
    name: "germes-export.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Объект;Долгота;Скорость\r\nСолнце;294.5;1.018\r\nЛуна;123.4;13.2", "utf8")
  });
  await expect(page.locator("#germesTabularStatus")).toContainText("Табличный экспорт прочитан");
  await expect(page.locator("#germesTabularDetails")).toContainText("Солнце");
  await expect(page.locator("#germesTabularDetails")).toContainText("294.5");
  await expect(page.locator("#germesColumnMapper")).toBeVisible();
  await page.locator("#germesMapObject").selectOption("0");
  await page.locator("#germesMapLongitude").selectOption("1");
  await page.locator("#germesMapLatitude").selectOption("");
  await page.locator("#germesMapSpeed").selectOption("2");
  const draftDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Сформировать JSON-эталон из выбранных столбцов" }).click();
  const downloadedDraft = await draftDownload;
  expect(downloadedDraft.suggestedFilename()).toContain(".germes-reference-draft.json");
  const draftText = await readFile(await downloadedDraft.path(), "utf8");
  const draft = JSON.parse(draftText);
  expect(draft.positions["Солнце"].longitudeDeg).toBe(294.5);
  expect(draft.positions["Луна"].longitudeSpeedDegPerDay).toBe(13.2);
  expect(draft.settings.timeZone).toBe("");
  await expect(page.locator("#germesColumnMapper")).toContainText("Заполните в JSON точную дату/время");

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
  const pholusFileResponse = await pholusFileResponsePromise;
  expect(pholusFileResponse.status()).toBe(200);
  const pholusFileBytes = await pholusFileResponse.body();
  expect(pholusFileBytes.length).toBe(182508);

  const result = page.locator("#result");
  const natalWheel = result.locator("svg").first();
  await expect(result.locator("h2").first()).toContainText("Натальная карта");
  await expect(result).toContainText("Swiss Ephemeris 3.02.00");
  await expect(result).toContainText("1200–2400 CE");
  await expect(result).toContainText("тропический");
  await expect(result).toContainText("Placidus");
  await expect(result.locator("svg").first()).toBeVisible();
  await expect(result).toContainText("Куспиды домов");
  await expect(result).toContainText("Паспорт расчёта");
  await expect(result).toContainText("Swiss Ephemeris DE441-derived built-in data");
  await expect(result).toContainText("Фол: номерной объект 5145");
  await expect(result).toContainText("ast5/se05145.se1");

  // Selectable chart points must open the explanation from this exact natal calculation.
  await result.locator('svg [data-wheel-planet="Vertex"]').click();
  await expect(wheelInspector(natalWheel)).toContainText("Vertex");
  await expect(wheelInspector(natalWheel)).toContainText("важными встречами");
  await result.locator('svg [data-wheel-planet="Парс Фортуны"]').click();
  await expect(wheelInspector(natalWheel)).toContainText("Парс Фортуны");
  await expect(wheelInspector(natalWheel)).toContainText("не обещание богатства");
  await result.locator('svg [data-wheel-house="1"]').click();
  await expect(wheelInspector(natalWheel)).toContainText("Куспид 1-го дома");
  await result.locator('svg [data-wheel-planet="Ascendant"]').click();
  await expect(wheelInspector(natalWheel)).toContainText("Ascendant");
  await expect(wheelInspector(natalWheel)).toContainText("Вопрос для самостоятельного исследования");
  await result.locator('svg [data-wheel-planet="Солнце"][data-wheel-ring="primary"]').dispatchEvent("click");
  await expect(wheelInspector(natalWheel)).toContainText("Традиционные достоинства");
  await expect(wheelInspector(natalWheel)).toContainText("Цепочка диспозиторов");

  // Interpolated lunar apsides must be visible, independently selectable,
  // and resolved to their own interpretation from this natal chart.
  const naturalApogee = result.locator('svg [data-wheel-planet="Лилит (интерполированный естественный апогей)"]');
  await expect(naturalApogee).toHaveCount(1);
  await naturalApogee.click();
  await expect(wheelInspector(natalWheel)).toContainText("интерполированный естественный лунный апогей Swiss Ephemeris");
  await expect(wheelInspector(natalWheel)).toContainText("не совпадающая с осциллирующим апогеем");
  const interpolatedPerigee = result.locator('svg [data-wheel-planet="Приап (интерполированный лунный перигей)"]');
  await expect(interpolatedPerigee).toHaveCount(1);
  await interpolatedPerigee.click();
  await expect(wheelInspector(natalWheel)).toContainText("интерполированный естественный лунный перигей Swiss Ephemeris");
  await expect(wheelInspector(natalWheel)).toContainText("не считать его средним перигеем или физическим объектом");

  // The imported GERMES fixture deliberately lacks JD values and uses
  // different metadata, so the UI must show a diagnostic-only comparison.
  await expect(page.locator("#compareGermesButton")).toBeEnabled();
  await page.locator("#compareGermesButton").click();
  await expect(page.locator("#germesComparisonResult")).toContainText("Сравнение не является сопоставимым");
  await expect(page.locator("#germesComparisonResult")).toContainText("epochs.jdUT");
  await expect(page.locator("#germesComparisonResult")).toContainText("house 1");

  // Save, export, and reopen a chart through the local archive workflow.
  await page.locator("#result [data-save-chart]").click();
  await expect(page.locator("#result [data-save-chart]")).toHaveText("Сохранено в архиве");
  await page.locator('[data-mode="archive"]').click();
  await expect(page.locator("#archiveList")).toContainText("Browser smoke test");
  const archiveDownload = page.waitForEvent("download");
  await page.locator("#exportArchive").click();
  const archiveFile = await archiveDownload;
  expect(archiveFile.suggestedFilename()).toContain("astrologer-archive-");
  const archiveText = await readFile(await archiveFile.path(), "utf8");
  const archiveData = JSON.parse(archiveText);
  expect(archiveData.schema).toBe("astrologer-chart-archive");
  expect(archiveData.items).toHaveLength(1);
  expect(archiveData.items[0].name).toBe("Browser smoke test");
  await page.locator("#archiveList article").filter({hasText:"Browser smoke test"}).locator("[data-view-chart]").click();
  await expect(result.locator("h2").first()).toContainText("Натальная карта");
  await expect(result).toContainText("Паспорт расчёта");
  await page.locator('[data-mode="archive"]').click();
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#archiveList [data-delete-chart]").click();
  await expect(page.locator("#archiveList")).toContainText("Архив пока пуст");
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#importArchiveFile").setInputFiles(await archiveFile.path());
  await expect(page.locator("#archiveList")).toContainText("Browser smoke test");

  // Each calculation mode must disclose the same engine and data provenance.
  await page.locator('[data-mode="synastry"]').click();
  await expect(page.locator('[data-mode="synastry"]')).toHaveClass(/active/);
  await expect(page.locator("#synastryFields")).toBeVisible();
  // Re-establish the first chart inputs after the archive import workflow;
  // archive restoration must not be relied on to populate the live form.
  await page.locator("#person").fill("Browser smoke test");
  await page.locator("#birthDate").fill("2000-01-15");
  await page.locator("#birthTime").fill("12:00");
  await page.locator("#birthPlace").fill("Семей, Казахстан");
  await page.locator("#latitude").fill("50.41");
  await page.locator("#longitude").fill("80.23");
  await page.locator("#timezone").fill("Asia/Almaty");
  await page.locator("#personB").fill("Second browser smoke chart");
  await page.locator("#birthDateB").fill("1998-06-20");
  await page.locator("#birthTimeB").fill("08:30");
  await page.locator("#birthPlaceB").fill("Семей, Казахстан");
  // Exact time is supplied, so provide the second chart coordinates as well;
  // without them the application correctly omits that chart's house cusps.
  await page.locator("#latitudeB").fill("50.41");
  await page.locator("#longitudeB").fill("80.23");
  await page.locator("#timezoneB").fill("Asia/Almaty");
  // Re-select the intended calculation mode after all field interactions.
  await page.locator('[data-mode="synastry"]').click();
  await expect(page.locator('[data-mode="synastry"]')).toHaveClass(/active/);
  const synastryFormState = await page.locator("#chartForm").evaluate(form => ({
    valid: form.checkValidity(),
    invalidFields: [...form.querySelectorAll(":invalid")].map(element => ({
      id: element.id, value: element.value, required: element.required,
      disabled: element.disabled, hidden: Boolean(element.closest(".hidden"))
    }))
  }));
  expect(synastryFormState.valid, JSON.stringify(synastryFormState)).toBe(true);
  expect(synastryFormState.invalidFields, JSON.stringify(synastryFormState.invalidFields)).toEqual([]);
  await page.locator("#chartForm button[type='submit']").click();
  await expect(page.locator("#chartForm")).toHaveAttribute("data-calculation-mode", "synastry");
  await expect(result.locator("h2").first()).toContainText("Синастрия");
  await expect(result).toContainText("Карта 2:");
  await expect(result).toContainText("Паспорт расчёта");
  // The second synastry ring must resolve its own house-cusp explanation.
  const synastryWheel = result.locator('svg[data-wheel-chart="Синастрия · две натальные карты"]');
  const secondHouseCusp = result.locator('svg[data-wheel-chart="Синастрия · две натальные карты"] [data-wheel-house="1"][data-wheel-house-ring="secondary"]');
  await expect(secondHouseCusp).toHaveCount(1);
  await secondHouseCusp.dispatchEvent("click");
  await expect(wheelInspector(synastryWheel)).toContainText("Куспид 1-го дома · вторая карта");
  await expect(wheelInspector(synastryWheel)).not.toContainText("Долгота куспида не найдена");
  // Planet markers in both synastry rings must resolve against their own
  // chart context, not reuse the interpretation from the other person.
  const firstSynastrySun = result.locator('svg[data-wheel-chart="Синастрия · две натальные карты"] [data-wheel-planet="Солнце"][data-wheel-ring="primary"]');
  const secondSynastrySun = result.locator('svg[data-wheel-chart="Синастрия · две натальные карты"] [data-wheel-planet="Солнце"][data-wheel-ring="secondary"]');
  await expect(firstSynastrySun).toHaveCount(1);
  await expect(secondSynastrySun).toHaveCount(1);
  await firstSynastrySun.dispatchEvent("click");
  await expect(wheelInspector(synastryWheel)).toContainText("Солнце");
  await expect(wheelInspector(synastryWheel)).toContainText("Традиционные достоинства");
  await expect(wheelInspector(synastryWheel)).toContainText("Цепочка диспозиторов");
  const firstSunReading = await wheelInspector(synastryWheel).textContent();
  await secondSynastrySun.dispatchEvent("click");
  await expect(wheelInspector(synastryWheel)).toContainText("Солнце · второй круг");
  await expect(wheelInspector(synastryWheel)).toContainText("Традиционные достоинства");
  await expect(wheelInspector(synastryWheel)).toContainText("Цепочка диспозиторов");
  const secondSunReading = await wheelInspector(synastryWheel).textContent();
  expect(secondSunReading).not.toBe(firstSunReading);
  // Synastry's two-ring chart must have its own downloadable visual artifact.
  const synastrySvgExport = result.locator('.export-tools[aria-label="Экспорт: Синастрия · две натальные карты"] [data-export-chart="svg"]');
  const synastryPngExport = result.locator('.export-tools[aria-label="Экспорт: Синастрия · две натальные карты"] [data-export-chart="png"]');
  await expect(synastrySvgExport).toHaveCount(1);
  await expect(synastryPngExport).toHaveCount(1);
  const synastrySvgDownload = page.waitForEvent("download");
  await synastrySvgExport.click();
  const synastrySvgFile = await synastrySvgDownload;
  expect(synastrySvgFile.suggestedFilename()).toContain("синастрия-две-натальные-карты.svg");

  await page.locator('[data-mode="transits"]').click();
  await page.locator("#transitDateTime").fill("2000-02-01T12:00");
  await page.locator("#transitOffset").fill("Asia/Almaty");
  // The natal instant lies inside this local calendar day, creating exact
  // same-body conjunction controls for the event-specific chart pipeline.
  await page.locator("#transitCalendarStart").fill("2000-01-15");
  await page.locator("#transitCalendarEnd").fill("2000-01-15");
  await page.locator("#chartForm button[type='submit']").click();
  const transitOutput = await result.textContent();
  expect(transitOutput, "Transit calculation output (including the application error detail)").toContain("Транзиты");
  await expect(result).toContainText("Паспорт расчёта");
  // Transit and natal markers share one biwheel but must open distinct,
  // ring-specific interpretations from the transit calculation context.
  const transitMomentWheel = result.locator('svg[data-wheel-chart="Отдельная карта момента транзита"]');
  const transitMomentInspector = transitMomentWheel.locator("xpath=following-sibling::*[1]");
  await expect(transitMomentWheel).toHaveCount(1);
  for (const [marker,expected] of [["Ascendant","Ascendant"],["MC","MC"],["Vertex","Vertex"],["Парс Фортуны","Парс Фортуны"]]) {
    const point = transitMomentWheel.locator('[data-wheel-planet="'+marker+'"]');
    await expect(point).toHaveCount(1);
    await point.dispatchEvent("click");
    await expect(transitMomentInspector).toContainText(expected);
    await expect(transitMomentInspector.locator("p")).toHaveCount(1);
  }
  const transitWheel = result.locator('svg[data-wheel-chart="Транзиты поверх натальной карты"]');
  const transitInspector = transitWheel.locator("xpath=following-sibling::*[1]");
  const transitSun = transitWheel.locator('[data-wheel-planet="Солнце"][data-wheel-ring="primary"]');
  const natalSunInTransit = transitWheel.locator('[data-wheel-planet="Солнце"][data-wheel-ring="secondary"]');
  await expect(transitWheel).toHaveCount(1);
  await expect(transitSun).toHaveCount(1);
  await expect(natalSunInTransit).toHaveCount(1);
  await transitSun.dispatchEvent("click");
  await expect(transitInspector).toContainText("Солнце");
  await expect(transitInspector).toContainText("Традиционные достоинства");
  await expect(transitInspector).toContainText("Цепочка диспозиторов");
  const transitSunReading = await transitInspector.textContent();
  await natalSunInTransit.dispatchEvent("click");
  await expect(transitInspector).toContainText("Солнце · второй круг");
  await expect(transitInspector).toContainText("Традиционные достоинства");
  await expect(transitInspector).toContainText("Цепочка диспозиторов");
  const natalSunReading = await transitInspector.textContent();
  expect(natalSunReading).not.toBe(transitSunReading);
  const transitChartCount=await result.locator("svg[data-wheel-chart]").count();
  expect(transitChartCount).toBeGreaterThan(2);
  await expect(result.locator(".export-tools [data-export-chart='svg']")).toHaveCount(transitChartCount);
  await expect(result.locator(".export-tools [data-export-chart='png']")).toHaveCount(transitChartCount);
  await expect(result).toContainText("Карты и адресные расшифровки точных контактов");
  const exactSunEvent=result.locator('[data-transit-calendar-event]').filter({hasText:"Солнце — Соединение — Солнце"}).first();
  await expect(exactSunEvent).toBeVisible();
  const exactSunEventWheel=exactSunEvent.locator("svg[data-wheel-chart]");
  await expect(exactSunEventWheel).toHaveCount(1);
  await expect(exactSunEventWheel.locator('[data-wheel-planet="Солнце"][data-wheel-ring="primary"]')).toHaveCount(1);
  await expect(exactSunEventWheel.locator('[data-wheel-planet="Солнце"][data-wheel-ring="secondary"]')).toHaveCount(1);
  // An exact-event wheel is a complete chart for that instant, not a single highlighted transit marker.
  for (const planet of ["Луна", "Меркурий", "Венера", "Марс", "Юпитер", "Сатурн"]) {
    await expect(exactSunEventWheel.locator('[data-wheel-planet="' + planet + '"][data-wheel-ring="primary"]')).toHaveCount(1);
  }
  await exactSunEventWheel.locator('[data-wheel-planet="Солнце"][data-wheel-ring="primary"]').dispatchEvent("click");
  await expect(wheelInspector(exactSunEventWheel)).toContainText("Солнце");
  await expect(wheelInspector(exactSunEventWheel)).toContainText("Традиционные достоинства");
  await expect(exactSunEvent).toContainText("Точный транзитный контакт");
  const eventSvgExport=exactSunEvent.locator(".export-tools [data-export-chart='svg']");
  await expect(eventSvgExport).toHaveCount(1);
  const eventSvgDownload=page.waitForEvent("download");
  await eventSvgExport.click();
  const eventSvgFile=await eventSvgDownload;
  expect(eventSvgFile.suggestedFilename()).toContain("точный-контакт");
  const transitOverlayExport = result.locator('.export-tools[aria-label="Экспорт: Транзиты поверх натальной карты"] [data-export-chart="svg"]');
  const transitMomentExport = result.locator('.export-tools[aria-label="Экспорт: Отдельная карта момента транзита"] [data-export-chart="svg"]');
  await expect(transitOverlayExport).toHaveCount(1);
  await expect(transitMomentExport).toHaveCount(1);
  const transitSvgDownload = page.waitForEvent("download");
  await transitOverlayExport.click();
  const transitSvgFile = await transitSvgDownload;
  expect(transitSvgFile.suggestedFilename()).toContain("транзиты-поверх-натальной-карты.svg");
  const transitMomentSvgDownload = page.waitForEvent("download");
  await transitMomentExport.click();
  const transitMomentSvgFile = await transitMomentSvgDownload;
  expect(transitMomentSvgFile.suggestedFilename()).toContain("отдельная-карта-момента-транзита.svg");
  await expect(result.locator("[data-save-chart]")).toBeVisible();
  await result.locator("[data-save-chart]").click();
  await expect(result.locator("[data-save-chart]")).toContainText("Сохранено в архиве");
  await page.locator('[data-mode="archive"]').click();
  await expect(page.locator("#archiveList")).toContainText("режим: transits");
  await page.locator("#archiveList article").filter({hasText:"режим: transits"}).locator("[data-view-chart]").click();
  await expect(page.locator("#archivedCalculationView")).toContainText("сохранённый снимок исходного расчёта");
  await expect(page.locator("#archivedCalculationView")).toContainText("Транзиты к натальной карте");

  await page.locator('[data-mode="progressions"]').click();
  await page.locator("#progressedDateTime").fill("2000-02-01T12:00");
  await page.locator("#progressedTimezone").fill("Asia/Almaty");
  await page.locator("#chartForm button[type='submit']").click();
  await expect(result.locator("h2").first()).toContainText("Вторичные прогрессии");
  await expect(result).toContainText("Паспорт расчёта");
  await expect(result.locator('svg[data-wheel-chart="Круг вторичных прогрессий"] [data-wheel-planet="Ascendant"]')).toBeVisible();
  await expect(result.locator('svg[data-wheel-chart="Круг вторичных прогрессий"] [data-wheel-planet="Descendant"]')).toBeVisible();
  await expect(result.locator('svg[data-wheel-chart="Круг вторичных прогрессий"] [data-wheel-planet="MC"]')).toBeVisible();
  await expect(result.locator('svg[data-wheel-chart="Круг вторичных прогрессий"] [data-wheel-planet="IC"]')).toBeVisible();
  const progressionWheel = result.locator('svg[data-wheel-chart="Круг вторичных прогрессий"]');
  const progressionTable = result.getByRole("heading", { name: "Прогрессивные положения" }).locator("xpath=following-sibling::div[1]").locator("table");
  for (const planet of ["Солнце", "Луна", "Хирон", "Лилит (средний апогей)"]) {
    await expectWheelMarkerMatchesTable(progressionWheel, progressionTable, planet, 1, 4);
  }
  await expectPrimarySunInterpretation(progressionWheel);
  await result.locator('svg[data-wheel-chart="Круг вторичных прогрессий"] [data-wheel-planet="Vertex"]').click();
  await expect(wheelInspector(progressionWheel)).toContainText("Vertex");
  await expect(wheelInspector(progressionWheel)).toContainText("важными встречами");
  await result.locator('svg[data-wheel-chart="Круг вторичных прогрессий"] [data-wheel-planet="Парс Фортуны"]').click();
  await expect(wheelInspector(progressionWheel)).toContainText("Парс Фортуны");
  await expect(wheelInspector(progressionWheel)).toContainText("не обещание богатства");
  await expect(result.locator('svg[data-wheel-chart="Круг вторичных прогрессий"] .secondary-dot').first()).toBeVisible();
  // Progressions must export the calculated progression wheel, not the natal wheel.
  const progressionSvgExport = result.locator('.export-tools[aria-label="Экспорт: Круг вторичных прогрессий"] [data-export-chart="svg"]');
  const progressionPngExport = result.locator('.export-tools[aria-label="Экспорт: Круг вторичных прогрессий"] [data-export-chart="png"]');
  await expect(progressionSvgExport).toHaveCount(1);
  await expect(progressionPngExport).toHaveCount(1);
  const progressionSvgDownload = page.waitForEvent("download");
  await progressionSvgExport.click();
  const progressionSvgFile = await progressionSvgDownload;
  expect(progressionSvgFile.suggestedFilename()).toContain("круг-вторичных-прогрессий.svg");
  await result.locator('svg[data-wheel-chart="Круг вторичных прогрессий"] [data-wheel-planet="Солнце"][data-wheel-ring="secondary"] circle.secondary-dot').click();
  await expect(wheelInspector(progressionWheel)).toContainText("Солнце · второй круг");

  // The progression archive snapshot must retain its chart and its targeted readings.
  await result.locator("[data-save-chart]").click();
  await expect(result.locator("[data-save-chart]")).toContainText("Сохранено в архиве");
  await page.locator('[data-mode="archive"]').click();
  const progressionArchiveArticle = page.locator("#archiveList article").filter({hasText:"режим: progressions"});
  await expect(progressionArchiveArticle).toHaveCount(1);
  await progressionArchiveArticle.locator("[data-view-chart]").click();
  await expect(page.locator("#archivedCalculationView")).toContainText("сохранённый снимок исходного расчёта");
  await expect(page.locator("#archivedCalculationView")).toContainText("Интерпретация прогрессивных положений");
  await expect(page.locator("#archivedCalculationView button")).toHaveCount(1);
  await expect(page.locator("#archivedCalculationView button").first()).toContainText("Круг вторичных прогрессий");
  const progressionBackupDownload = page.waitForEvent("download");
  await page.locator("#exportArchive").click();
  const progressionBackupFile = await progressionBackupDownload;
  const progressionBackup = JSON.parse(await readFile(await progressionBackupFile.path(), "utf8"));
  const progressionRecord = progressionBackup.items.find(item => item.snapshot?.mode === "progressions");
  expect(progressionRecord.snapshot.charts.map(chart => chart.title)).toEqual(["Круг вторичных прогрессий"]);
  expect(progressionRecord.positions.Солнце.longitude).toBeGreaterThanOrEqual(0);
  expect(progressionRecord.angles.Asc).toBeGreaterThanOrEqual(0);
  expect(progressionRecord.cusps).toHaveLength(12);

  await page.locator('[data-mode="directions"]').click();

  await page.locator('[data-mode="directions"]').click();
  await expect(page.locator("#includeMeridianAnglePromissors")).not.toBeChecked();
  await page.locator("#includeMeridianAnglePromissors").check();
  await page.locator("#directionMaxYears").fill("150");
  await page.locator("#chartForm button[type='submit']").click();
  await expect(result.locator("h2").first()).toContainText("Первичные дирекции");
  await expect(result).toContainText("Паспорт расчёта");
  await expect(result.locator("th").filter({hasText:"Нормализованная дуга"}).first()).toBeVisible();
  await expect(result.locator("th").filter({hasText:"Нормализованная дуга"}).nth(1)).toBeVisible();
  const meridianDirectionTable=result.locator('table[data-direction-table="meridian"]');
  await expect(meridianDirectionTable).toContainText("угол карты");
  await expect(meridianDirectionTable).toContainText("ASC");
  await expect(meridianDirectionTable).toContainText("DSC");
  await expect(result).toContainText("Возраст и календарная дата намеренно не рассчитываются");
  await expect(result.locator("td").filter({hasText:"Не датируется"}).first()).toBeVisible();
  await expect(result.locator("th").filter({hasText:"Тип промиссора"})).toHaveCount(2);
  await expect(result).toContainText("угол карты");
  await expect(result.locator("tr").filter({hasText:"ASC"}).filter({hasText:"угол карты"}).first()).toBeVisible();
  await expect(result.locator("tr").filter({hasText:"DSC"}).filter({hasText:"угол карты"}).first()).toBeVisible();
  await expect(result.getByRole("heading",{name:"Подробная символическая интерпретация меридианных дирекций"})).toBeVisible();
  await expect(result.locator('svg[aria-label="Карта меридианных первичных дирекций"]')).toBeVisible();
  await expect(result.getByRole("heading",{name:"Адресная расшифровка каждой парной дирекции"})).toBeVisible();
  await expect(result.getByRole("heading",{name:"Адресная расшифровка аспектных дирекций"})).toBeVisible();
  await expect(result.locator('svg[aria-label="Карта дирекций к ASC и DSC"]')).toBeVisible();
  await expect(result.getByRole("heading",{name:"Адресная расшифровка каждой дирекции OA/OD"})).toBeVisible();
  await expect(result.locator('svg[aria-label="Карта парных дирекций Ptolemy / Placidus-classic"]')).toBeVisible();
  await expect(result.locator('svg[aria-label="Карта аспектных первичных дирекций"]')).toBeVisible();
  const directionSvgCount=await result.locator(".direction-arc-chart svg").count();
  expect(directionSvgCount).toBeGreaterThan(0);
  await expect(result.locator(".direction-arc-chart .export-tools [data-export-chart='svg']")).toHaveCount(directionSvgCount);
  const directionSvgDownload=page.waitForEvent("download");
  await result.locator(".direction-arc-chart .export-tools [data-export-chart='svg']").filter({hasText:"Карта парных дирекций Ptolemy / Placidus-classic"}).click();
  const directionSvgFile=await directionSvgDownload;
  expect(directionSvgFile.suggestedFilename()).toContain("карта-парных-дирекций-ptolemy-placidus-classic.svg");

  await page.locator('[data-mode="returns"]').click();
  await page.locator("#returnYear").fill("2001");
  await page.locator("#returnTargetDateTime").fill("2001-01-15T12:00");
  await page.locator("#returnTimezone").fill("Asia/Almaty");
  await page.locator("#chartForm button[type='submit']").click();
  await expect(result.locator("h2").first()).toContainText("Соляр, лунар");
  await expect(result).toContainText("Паспорт расчёта");
  await expect(result.locator(".export-tools [data-export-chart='svg']")).toHaveCount(3);
  await expect(result.locator(".export-tools [data-export-chart='png']")).toHaveCount(3);
  const returnPositionTables = result.locator('table:has(th:text-is("Положение"))');
  await expect(returnPositionTables).toHaveCount(2);
  const solarReturnWheel = result.locator('svg[data-wheel-chart="Соляр"]');
  const lunarReturnWheel = result.locator('svg[data-wheel-chart="Лунар"]');
  const solarArcWheel = result.locator('svg[data-wheel-chart="Солнечная дуга"]');
  for (const planet of ["Солнце", "Луна", "Хирон"]) {
    await expectWheelMarkerMatchesTable(solarReturnWheel, returnPositionTables.nth(0), planet, 2, 3);
    await expectWheelMarkerMatchesTable(lunarReturnWheel, returnPositionTables.nth(1), planet, 2, 3);
  }
  await expectPrimarySunInterpretation(solarReturnWheel);
  await expectPrimarySunInterpretation(lunarReturnWheel);
  await expectPrimarySunInterpretation(result.locator('svg[data-wheel-chart="Солнечная дуга"]'));
  const directedReturnTable = result.locator('table:has(th:text-is("Направленное положение"))');
  for (const planet of ["Солнце", "Луна", "Хирон"]) {
    await expectWheelMarkerMatchesTable(result.locator('svg[data-wheel-chart="Солнечная дуга"]'), directedReturnTable, planet, 2, 3);
  }
  const lunarSvgDownload = page.waitForEvent("download");
  await result.locator(".export-tools [data-export-chart='svg'][data-export-chart-index='1']").click();
  const lunarSvgFile = await lunarSvgDownload;
  expect(lunarSvgFile.suggestedFilename()).toContain("лунар.svg");
  const solarArcPngDownload = page.waitForEvent("download");
  await result.locator(".export-tools [data-export-chart='png'][data-export-chart-index='2']").click();
  const solarArcPngFile = await solarArcPngDownload;
  expect(solarArcPngFile.suggestedFilename()).toContain("солнечная-дуга.png");
  await solarReturnWheel.locator('[data-wheel-planet="Vertex"]').click();
  await expect(wheelInspector(solarReturnWheel)).toContainText("Vertex");
  await expect(wheelInspector(solarReturnWheel)).toContainText("важными встречами");
  await result.locator('svg[data-wheel-chart="Лунар"] [data-wheel-planet="MC"]').click();
  await expect(wheelInspector(lunarReturnWheel)).toContainText("MC");
  await expect(wheelInspector(lunarReturnWheel)).toContainText("Вопрос для самостоятельного исследования");
  await result.locator('svg[data-wheel-chart="Солнечная дуга"] [data-wheel-planet="Ascendant"]').click();
  await expect(wheelInspector(solarArcWheel)).toContainText("Ascendant");
  await result.locator('svg[data-wheel-chart="Солнечная дуга"] [data-wheel-planet="Vertex"]').dispatchEvent("click");
  await expect(wheelInspector(solarArcWheel)).toContainText("Vertex");
  await expect(wheelInspector(solarArcWheel)).toContainText("важными встречами");
  await result.locator('svg[data-wheel-chart="Солнечная дуга"] [data-wheel-planet="Парс Фортуны"]').click();
  await expect(wheelInspector(solarArcWheel)).toContainText("Парс Фортуны");
  await expect(wheelInspector(solarArcWheel)).toContainText("не обещание богатства");

  // All three return charts and their separate interpretations survive archive reopen.
  await result.locator("[data-save-chart]").click();
  await expect(result.locator("[data-save-chart]")).toContainText("Сохранено в архиве");
  await page.locator('[data-mode="archive"]').click();
  const returnsArchiveArticle = page.locator("#archiveList article").filter({hasText:"режим: returns"});
  await expect(returnsArchiveArticle).toHaveCount(1);
  await returnsArchiveArticle.locator("[data-view-chart]").click();
  const archivedReturns = page.locator("#archivedCalculationView");
  await expect(archivedReturns).toContainText("Интерпретация соляра");
  await expect(archivedReturns).toContainText("Интерпретация лунара");
  await expect(archivedReturns).toContainText("Дирекции солнечной дуги");
  await expect(archivedReturns.locator("button")).toHaveCount(3);
  await expect(archivedReturns.locator("button").nth(0)).toContainText("Соляр");
  await expect(archivedReturns.locator("button").nth(1)).toContainText("Лунар");
  await expect(archivedReturns.locator("button").nth(2)).toContainText("Солнечная дуга");
  const returnsBackupDownload = page.waitForEvent("download");
  await page.locator("#exportArchive").click();
  const returnsBackupFile = await returnsBackupDownload;
  const returnsBackup = JSON.parse(await readFile(await returnsBackupFile.path(), "utf8"));
  const returnsRecord = returnsBackup.items.find(item => item.snapshot?.mode === "returns");
  expect(returnsRecord.snapshot.charts.map(chart => chart.title)).toEqual(["Соляр", "Лунар", "Солнечная дуга"]);
  expect(returnsRecord.snapshot.reportText).toContain("Интерпретация соляра");
  expect(returnsRecord.snapshot.reportText).toContain("Интерпретация лунара");
  expect(returnsRecord.positions.Солнце.longitude).toBeGreaterThanOrEqual(0);
  expect(returnsRecord.angles.Asc).toBeGreaterThanOrEqual(0);
  expect(returnsRecord.cusps).toHaveLength(12);

  await page.locator('[data-mode="moment"]').click();

  await page.locator('[data-mode="moment"]').click();
  await page.locator("#chartForm button[type='submit']").click();
  await expect(result.locator("h2").first()).toContainText("Карта выбранного момента");
  await expect(result).toContainText("Паспорт расчёта");
  const momentWheel = result.locator('svg[data-wheel-chart="Карта выбранного момента"]');
  await expect(momentWheel).toHaveCount(1);
  await expectPrimarySunInterpretation(momentWheel);
  const momentSvgExport = result.locator('.export-tools[aria-label="Экспорт натальной карты"] [data-export-chart="svg"]');
  await expect(momentSvgExport).toHaveCount(1);
  const momentSvgDownload = page.waitForEvent("download");
  await momentSvgExport.click();
  const momentSvgFile = await momentSvgDownload;
  expect(momentSvgFile.suggestedFilename()).toContain("карта-выбранного-момента.svg");

  // Unknown birth time must never fabricate angles, houses or sensitive points.
  await page.locator('[data-mode="natal"]').click();
  await page.locator("#unknownTime").check();
  await expect(page.locator("#birthTime")).toBeDisabled();
  await page.locator("#chartForm button[type='submit']").click();
  await expect.poll(() => result.locator("h2").first().textContent()).not.toBeNull();
  await expect(result.locator("h2").first()).toContainText("Натальная карта без известного времени");
  await expect(result).toContainText("условный расчётный момент 12:00");
  await expect(result).toContainText("Ascendant, MC, дома, Vertex и Парс Фортуны не рассчитаны");
  const unknownTimeWheel = result.locator('svg[data-wheel-chart="Натальная карта · без времени рождения"]');
  await expect(unknownTimeWheel).toHaveCount(1);
  for (const point of ["Ascendant", "MC", "Vertex", "Парс Фортуны"]) {
    await expect(unknownTimeWheel.locator('[data-wheel-planet="'+point+'"]')).toHaveCount(0);
  }
  await expect(result).not.toContainText("Куспиды домов");
  await expect(result).toContainText("Аспекты между планетами");

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});

test("synastry with both birth times unknown keeps both charts free of fabricated angles and houses", async ({ page }) => {
  const pageErrors = [];
  const consoleErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Астролог" })).toBeVisible();
  await expect.poll(() => page.locator("html").getAttribute("data-app-ready"), { timeout: 15_000 }).toBe("true");

  await page.locator('[data-mode="synastry"]').click();
  await page.locator("#person").fill("Человек A · неизвестное время");
  await page.locator("#birthDate").fill("1970-09-12");
  await page.locator("#unknownTime").check();
  await expect(page.locator("#birthTime")).toBeDisabled();
  await page.locator("#birthPlace").evaluate(element => element.removeAttribute("required"));
  await page.locator("#latitude").fill("50.41");
  await page.locator("#longitude").fill("80.23");
  await page.locator("#timezone").fill("Asia/Almaty");

  await page.locator("#personB").fill("Человек B · неизвестное время");
  await page.locator("#birthDateB").fill("1972-04-03");
  await page.locator("#unknownTimeB").check();
  await expect(page.locator("#birthTimeB")).toBeDisabled();
  await page.locator("#timezoneB").fill("Asia/Almaty");

  const formState = await page.locator("#chartForm").evaluate(form => ({
    valid: form.checkValidity(),
    invalidFields: [...form.querySelectorAll(":invalid")].map(element => ({
      id: element.id,
      value: element.value,
      required: element.required
    }))
  }));
  expect(formState.valid, JSON.stringify(formState)).toBe(true);
  expect(formState.invalidFields, JSON.stringify(formState.invalidFields)).toEqual([]);

  await page.locator("#chartForm button[type='submit']").click();
  const result = page.locator("#result");
  await expect(result.locator("h2").first()).toContainText("Синастрия");
  await expect(result).toContainText("Время первой карты неизвестно");
  await expect(result).toContainText("Время второй карты неизвестно");
  await expect(result).toContainText("условный полдень");
  await expect(result).toContainText("Межпланетные аспекты");

  const wheel = result.locator('svg[data-wheel-chart="Синастрия · две натальные карты"]');
  await expect(wheel).toHaveCount(1);
  for (const ring of ["primary", "secondary"]) {
    for (const point of ["Ascendant", "Descendant", "MC", "IC", "Vertex", "Парс Фортуны"]) {
      await expect(wheel.locator('[data-wheel-planet="' + point + '"][data-wheel-ring="' + ring + '"]')).toHaveCount(0);
    }
    await expect(wheel.locator('[data-wheel-house][data-wheel-house-ring="' + ring + '"]')).toHaveCount(0);
    await expect(wheel.locator('[data-wheel-planet="Солнце"][data-wheel-ring="' + ring + '"]')).toHaveCount(1);
  }

  const firstSun = wheel.locator('[data-wheel-planet="Солнце"][data-wheel-ring="primary"]');
  const secondSun = wheel.locator('[data-wheel-planet="Солнце"][data-wheel-ring="secondary"]');
  await firstSun.dispatchEvent("click");
  await expect(wheelInspector(wheel)).toContainText("Солнце");
  await expect(wheelInspector(wheel)).toContainText("Традиционные достоинства");
  const firstReading = await wheelInspector(wheel).textContent();
  await secondSun.dispatchEvent("click");
  await expect(wheelInspector(wheel)).toContainText("Солнце · второй круг");
  await expect(wheelInspector(wheel)).toContainText("Традиционные достоинства");
  expect(await wheelInspector(wheel).textContent()).not.toBe(firstReading);

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});

test("second synastry chart resolves its own city, coordinates and historical timezone", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.route("https://nominatim.openstreetmap.org/**", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify([
      { lat: "50.41", lon: "80.23", name: "Семей", display_name: "Семей, Абайская область, Казахстан", address: { city: "Семей", state: "Абайская область", country: "Казахстан" } },
      { lat: "51.16", lon: "71.47", name: "Астана", display_name: "Астана, Казахстан", address: { city: "Астана", country: "Казахстан" } }
    ])
  }));
  await page.route("https://api.geotimezone.com/public/timezone**", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ iana_timezone: "Asia/Almaty" })
  }));

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Астролог" })).toBeVisible();
  await expect.poll(() => page.locator("html").getAttribute("data-app-ready"), { timeout: 15_000 }).toBe("true");
  await page.locator('[data-mode="synastry"]').click();

  await page.locator("#person").fill("Первая карта");
  await page.locator("#birthDate").fill("1970-09-12");
  await page.locator("#birthTime").fill("12:00");
  await page.locator("#birthPlace").fill("Семей, Казахстан");
  await page.locator("#latitude").fill("50.41");
  await page.locator("#longitude").fill("80.23");
  await page.locator("#timezone").fill("Asia/Almaty");

  await page.locator("#personB").fill("Вторая карта");
  await page.locator("#birthDateB").fill("1998-06-20");
  await page.locator("#birthTimeB").fill("08:30");
  await page.locator("#birthPlaceB").fill("Семей, Казахстан");
  await expect(page.locator("#resolveBirthPlaceB")).toBeVisible();
  await page.locator("#resolveBirthPlaceB").click();
  await expect(page.locator("#placeChoiceWrapB")).toBeVisible();
  await expect(page.locator("#placeChoiceB option")).toHaveCount(2);
  await page.locator("#placeChoiceB").selectOption("0");

  await expect(page.locator("#latitudeB")).toHaveValue("50.41");
  await expect(page.locator("#longitudeB")).toHaveValue("80.23");
  await expect(page.locator("#timezoneB")).toHaveValue("Asia/Almaty");
  await expect(page.locator("#placeLookupStatusB")).toContainText("UTC+07:00");

  await page.locator("#chartForm button[type='submit']").click();
  const result = page.locator("#result");
  await expect(result.locator("h2").first()).toContainText("Синастрия");
  await expect(result).toContainText("Вторая карта: 1998-06-20T01:30:00.000Z");
  const wheel = result.locator('svg[data-wheel-chart="Синастрия · две натальные карты"]');
  await expect(wheel).toHaveCount(1);
  await expect(wheel.locator('[data-wheel-house="1"][data-wheel-house-ring="secondary"]')).toHaveCount(1);
  await expect(wheel.locator('[data-wheel-planet="Солнце"][data-wheel-ring="secondary"]')).toHaveCount(1);
  expect(pageErrors).toEqual([]);
});

test("Koch and Regiomontanus render their own twelve house cusps and chart interpretations", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Астролог" })).toBeVisible();
  await expect.poll(() => page.locator("html").getAttribute("data-app-ready"), { timeout: 15_000 }).toBe("true");

  for (const [system, label] of [["koch", "Кох"], ["regiomontanus", "Региомонтан"]]) {
    await page.locator("#person").fill("Контрольная карта " + label);
    await page.locator("#birthDate").fill("2000-01-01");
    await page.locator("#birthTime").fill("12:00");
    await page.locator("#birthPlace").fill("Greenwich, United Kingdom");
    await page.locator("#latitude").fill("0");
    await page.locator("#longitude").fill("0");
    await page.locator("#timezone").fill("UTC");
    await page.locator("#houseSystem").selectOption(system);
    await page.locator("#chartForm button[type='submit']").click();

    const result = page.locator("#result");
    await expect(result.locator("h2").first()).toContainText("Натальная карта");
    await expect(result).toContainText("Куспиды домов · " + label);
    const cuspHeading = result.locator("h3").filter({ hasText: "Куспиды домов · " + label });
    const cuspTable = cuspHeading.locator("xpath=following-sibling::div[1]//table");
    await expect(cuspTable.locator("tbody tr")).toHaveCount(12);
    const wheel = result.locator('svg[data-wheel-chart="Натальная карта"]');
    await expect(wheel).toHaveCount(1);
    await expect(wheel.locator('[data-wheel-planet="Солнце"][data-wheel-ring="primary"]')).toHaveCount(1);
    await expectPrimarySunInterpretation(wheel);
  }
  expect(pageErrors).toEqual([]);
});

test("switching house systems updates planet house assignments and addressed interpretations", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Астролог" })).toBeVisible();
  await expect.poll(() => page.locator("html").getAttribute("data-app-ready"), { timeout: 15_000 }).toBe("true");

  const systems = [
    ["whole-sign", "Целые знаки"],
    ["equal", "Равнодомная от Asc"],
    ["placidus", "Плацидус"],
    ["koch", "Кох"],
    ["regiomontanus", "Региомонтан"]
  ];
  const assignmentSnapshots = [];

  for (const [system, label] of systems) {
    await page.locator("#person").fill("Проверка домов " + label);
    await page.locator("#birthDate").fill("2000-01-01");
    await page.locator("#birthTime").fill("12:00");
    await page.locator("#birthPlace").fill("Семей, Казахстан");
    await page.locator("#latitude").fill("50.41");
    await page.locator("#longitude").fill("80.23");
    await page.locator("#timezone").fill("UTC");
    await page.locator("#houseSystem").selectOption(system);
    await page.locator("#chartForm button[type='submit']").click();

    const result = page.locator("#result");
    await expect(result.locator("h2").first()).toContainText("Натальная карта");
    await expect(result).toContainText("Куспиды домов · " + label);
    const cuspHeading = result.locator("h3").filter({ hasText: "Куспиды домов · " + label });
    const cuspTable = cuspHeading.locator("xpath=following-sibling::div[1]//table");
    await expect(cuspTable.locator("tbody tr")).toHaveCount(12);

    const planetHeading = result.locator("h3").filter({ hasText: "Планеты, лунные точки и астероиды" });
    const planetTable = planetHeading.locator("xpath=following-sibling::div[1]//table");
    const rows = await planetTable.locator("tbody tr").evaluateAll(nodes =>
      nodes.map(row => ({ planet: row.cells[0]?.textContent?.trim(), house: row.cells[6]?.textContent?.trim() }))
        .filter(item => item.planet && item.house && item.house !== "—")
    );
    expect(rows.length).toBeGreaterThan(0);
    assignmentSnapshots.push(rows.map(item => item.planet + ":" + item.house).join("|"));

    const placementHeading = result.locator("h3").filter({ hasText: "Подробная символическая интерпретация положений" });
    const placementText = await placementHeading.locator("xpath=following-sibling::article[1]").textContent();
    expect(placementText).toMatch(/\d+-й дом/);

    const rulerHeading = result.locator("h3").filter({ hasText: "Управители всех двенадцати домов и цепочки диспозиторов" });
    await expect(rulerHeading.locator("xpath=following-sibling::article[position() <= 12]")).toHaveCount(12);
    const wheel = result.locator('svg[data-wheel-chart="Натальная карта"]');
    await expect(wheel).toHaveCount(1);
  }

  expect(new Set(assignmentSnapshots).size).toBeGreaterThan(1);
  expect(pageErrors).toEqual([]);
});
