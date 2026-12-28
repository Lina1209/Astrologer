import { test, expect } from "@playwright/test";

test("browser initializes Swiss Ephemeris 3 WASM and calculates a natal chart", async ({ page }) => {
  const pageErrors = [];
  const wasmResponses = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("response", response => {
    if (response.url().endsWith(".wasm")) {
      wasmResponses.push({ status: response.status(), url: response.url() });
    }
  });

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Астролог" })).toBeVisible();

  const chart = await page.evaluate(async () => {
    const [{ calculateGeocentricPositions }, { calculateAnglesAndHouses }] = await Promise.all([
      import("/src/ephemeris.js"),
      import("/src/houses.js")
    ]);
    const instant = "2000-01-15T12:00:00Z";
    const planets = calculateGeocentricPositions(instant);
    const houses = calculateAnglesAndHouses({
      instant,
      latitude: 50.41,
      longitude: 80.23,
      houseSystem: "placidus"
    });
    return {
      source: planets.source,
      version: planets.engineVersion,
      planetCount: Object.keys(planets.positions).length,
      sun: planets.positions["Солнце"].longitude,
      moon: planets.positions["Луна"].longitude,
      houseCount: houses.cusps.length,
      ascendant: houses.ascendant,
      midheaven: houses.midheaven,
      houseSystem: houses.houseSystemName
    };
  });

  expect(chart.source).toContain("Swiss Ephemeris 3.02.00");
  expect(chart.version).toBe("3.02.00");
  expect(chart.planetCount).toBeGreaterThanOrEqual(20);
  expect(chart.sun).toBeGreaterThanOrEqual(0);
  expect(chart.sun).toBeLessThan(360);
  expect(chart.moon).toBeGreaterThanOrEqual(0);
  expect(chart.moon).toBeLessThan(360);
  expect(chart.houseCount).toBe(12);
  expect(chart.houseSystem).toBe("Placidus");
  expect(Number.isFinite(chart.ascendant)).toBe(true);
  expect(Number.isFinite(chart.midheaven)).toBe(true);
  expect(wasmResponses.some(response => response.status === 200)).toBe(true);
  expect(pageErrors).toEqual([]);
});
