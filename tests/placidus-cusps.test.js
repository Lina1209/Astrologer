import test from "node:test";
import assert from "node:assert/strict";
import { calculatePlacidusIntermediateCusps } from "../src/placidus-cusps.js";
import { calculateLocalSphericalPosition } from "../src/local-sphere.js";

const base = { localSiderealTime: 0, geographicLatitude: 0, obliquity: 23.4392911, samples: 2880 };

test("solves eight intermediate cusps on the equator", () => {
  const result = calculatePlacidusIntermediateCusps(base);
  assert.equal(result.status, "solved");
  for (const house of [2, 3, 5, 6, 8, 9, 11, 12]) {
    assert.ok(Number.isFinite(result.cusps[house]), `house ${house}`);
    assert.ok(result.cusps[house] >= 0 && result.cusps[house] < 360);
  }
  assert.deepEqual(Object.keys(result.cusps).sort(), ["11", "12", "2", "3", "5", "6", "8", "9"]);
  for (const [a, b] of [[2, 8], [3, 9], [5, 11], [6, 12]]) {
    const error = Math.abs(Math.abs(((result.cusps[b] - result.cusps[a] + 540) % 360) - 180) - 180);
    assert.ok(error < 1e-10, "opposite houses " + a + "/" + b);
  }
});

test("reports target temporal fractions for intermediate cusps", () => {
  const result = calculatePlacidusIntermediateCusps({ ...base, geographicLatitude: 35 });
  for (const house of [5, 6, 11, 12]) assert.equal(result.diagnostics[house].status, "solved");
  assert.equal(result.diagnostics[2].status, "solved");
  assert.equal(result.diagnostics[3].status, "solved");
  assert.equal(result.diagnostics[2].targetTemporalFraction, 5 / 6);
  assert.equal(result.diagnostics[3].targetTemporalFraction, 2 / 3);
  assert.equal(result.diagnostics[2].quadrant, "eastern-nocturnal");
  assert.equal(result.diagnostics[3].quadrant, "eastern-nocturnal");
  assert.equal(result.diagnostics[5].targetTemporalFraction, 1 / 3);
  assert.equal(result.diagnostics[6].targetTemporalFraction, 1 / 6);
  assert.equal(result.diagnostics[11].targetTemporalFraction, 1 / 3);
  assert.equal(result.diagnostics[12].targetTemporalFraction, 1 / 6);
});

test("non-equatorial Placidus roots satisfy the requested temporal fractions", () => {
  for (const geographicLatitude of [-45, -20, 20, 45]) {
    const options = { localSiderealTime: 73.25, geographicLatitude, obliquity: 23.4392911, samples: 2880 };
    const result = calculatePlacidusIntermediateCusps(options);
    assert.equal(result.status, "solved", "latitude " + geographicLatitude);
    for (const [house, target] of [[2, 5 / 6], [3, 2 / 3], [5, 1 / 3], [6, 1 / 6], [11, 1 / 3], [12, 1 / 6]]) {
      const position = calculateLocalSphericalPosition({
        longitude: result.cusps[house],
        obliquity: options.obliquity,
        localSiderealTime: options.localSiderealTime,
        geographicLatitude
      });
      assert.ok(Math.abs(position.temporalFraction - target) < 1e-8,
        "house " + house + " at latitude " + geographicLatitude);
    }
  }
});

test("rejects unsupported latitude and invalid search resolution", () => {
  assert.throws(() => calculatePlacidusIntermediateCusps({ ...base, geographicLatitude: 66 }), /широтами/);
  assert.throws(() => calculatePlacidusIntermediateCusps({ ...base, samples: 100 }), /шагов/);
});

test("never fabricates cusps when a unique root is unavailable", () => {
  const result = calculatePlacidusIntermediateCusps({ ...base, geographicLatitude: 65.9, samples: 360 });
  assert.ok(["solved", "incomplete"].includes(result.status));
  if (result.status === "incomplete") assert.equal(result.cusps, null);
});

test("Placidus cusp solver returns all eight intermediate cusps with exact antipodes", () => {
  for (const geographicLatitude of [-55, -20, 0, 20, 55]) {
    const result = calculatePlacidusIntermediateCusps({ localSiderealTime: 73.25, geographicLatitude, obliquity: 23.4392911, samples: 2880 });
    assert.equal(result.status, "solved", "latitude " + geographicLatitude);
    assert.deepEqual(Object.keys(result.cusps).sort(), ["11", "12", "2", "3", "5", "6", "8", "9"]);
    for (const [a, b] of [[2, 8], [3, 9], [5, 11], [6, 12]]) {
      assert.ok(Math.abs(Math.abs(((result.cusps[b] - result.cusps[a] + 540) % 360) - 180) - 180) < 1e-10);
    }
  }
});


test("equatorial cusps match independent analytic right-ascension control values", () => {
  // At geographic latitude 0°, AD=0 and both semi-arcs are exactly 90°.
  // The target fractions therefore imply H=150°, 120°, -30° and -60°.
  // Convert those RA values back to ecliptic longitude independently.
  const epsilon = base.obliquity * Math.PI / 180;
  const longitudeForRa = (ra) => {
    const angle = ra * Math.PI / 180;
    return (Math.atan2(Math.sin(angle), Math.cos(angle) * Math.cos(epsilon)) * 180 / Math.PI + 360) % 360;
  };
  const expected = {
    5: longitudeForRa(210),
    6: longitudeForRa(240),
    11: longitudeForRa(30),
    12: longitudeForRa(60)
  };
  const result = calculatePlacidusIntermediateCusps(base);
  assert.equal(result.status, "solved");
  for (const house of [5, 6, 11, 12]) {
    const error = Math.abs(((result.cusps[house] - expected[house] + 540) % 360) - 180);
    assert.ok(error < 1e-5, "house " + house + " expected " + expected[house] + " got " + result.cusps[house]);
    const position = calculateLocalSphericalPosition({
      longitude: result.cusps[house],
      obliquity: base.obliquity,
      localSiderealTime: base.localSiderealTime,
      geographicLatitude: 0
    });
    assert.ok(Math.abs(position.temporalFraction - result.diagnostics[house].targetTemporalFraction) < 1e-8);
  }
});


test("Placidus temporal roots remain stable across a wider latitude and sidereal-time grid", () => {
  const latitudes = [-50, -35, -15, 15, 35, 50];
  const siderealTimes = [0, 41.75, 137.2, 228.6, 319.9];
  for (const geographicLatitude of latitudes) {
    for (const localSiderealTime of siderealTimes) {
      const options = {
        localSiderealTime,
        geographicLatitude,
        obliquity: 23.4392911,
        samples: 1440
      };
      const result = calculatePlacidusIntermediateCusps(options);
      assert.equal(result.status, "solved",
        "latitude " + geographicLatitude + ", LST " + localSiderealTime);
      for (const [house, target] of [[2, 5 / 6], [3, 2 / 3], [5, 1 / 3], [6, 1 / 6], [11, 1 / 3], [12, 1 / 6]]) {
        const position = calculateLocalSphericalPosition({
          longitude: result.cusps[house],
          obliquity: options.obliquity,
          localSiderealTime,
          geographicLatitude
        });
        assert.ok(Math.abs(position.temporalFraction - target) < 1e-8,
          "house " + house + ", latitude " + geographicLatitude + ", LST " + localSiderealTime);
        assert.equal(position.semiArcStatus, "regular");
      }
    }
  }
});


test("Placidus cusps match independent spherical-equation reference values", () => {
  // Golden values independently solved from the closed-form ecliptic-to-equatorial
  // transform, signed hour angle, AD=asin(tan(phi)*tan(delta)), and the
  // Placidus temporal-fraction equations (not the production helper functions).
  const options = {
    localSiderealTime: 73.25,
    geographicLatitude: 20,
    obliquity: 23.4392911,
    samples: 2880
  };
  const expected = {
    5: 284.8844245997,
    6: 314.8775828448,
    11: 104.8844245997,
    12: 134.8775828448
  };
  const result = calculatePlacidusIntermediateCusps(options);
  assert.equal(result.status, "solved");
  for (const house of [5, 6, 11, 12]) {
    const error = Math.abs(((result.cusps[house] - expected[house] + 540) % 360) - 180);
    assert.ok(error < 1e-5,
      "house " + house + " expected " + expected[house] + " got " + result.cusps[house]);
  }
});

test("Placidus roots preserve the correct eastern and western temporal quadrants", () => {
  const result = calculatePlacidusIntermediateCusps({
    localSiderealTime: 73.25,
    geographicLatitude: 20,
    obliquity: 23.4392911,
    samples: 2880
  });
  assert.equal(result.status, "solved");
  for (const house of [5, 6]) {
    assert.ok(result.diagnostics[house].quadrant === "western-nocturnal");
  }
  for (const house of [11, 12]) {
    assert.ok(result.diagnostics[house].quadrant === "eastern-diurnal");
  }
  const raForLongitude = longitude => {
    const lambda = longitude * Math.PI / 180;
    const epsilon = 23.4392911 * Math.PI / 180;
    return (Math.atan2(Math.sin(lambda) * Math.cos(epsilon), Math.cos(lambda)) * 180 / Math.PI + 360) % 360;
  };
  for (const house of [11, 12]) {
    const hourAngle = ((73.25 - raForLongitude(result.cusps[house]) + 540) % 360) - 180;
    assert.ok(hourAngle < 0, "eastern diurnal cusp must have negative hour angle");
  }
  for (const house of [5, 6]) {
    const hourAngle = ((73.25 - raForLongitude(result.cusps[house]) + 540) % 360) - 180;
    assert.ok(hourAngle > 0, "western nocturnal cusp must have positive hour angle");
  }
});


test("Placidus near-limit reference values remain valid at 60 degrees latitude", () => {
  // Independent spherical-equation reference values for a high-latitude case.
  const options = {
    localSiderealTime: 137.2,
    geographicLatitude: 60,
    obliquity: 23.4392911,
    samples: 2880
  };
  const expected = {
    5: 348.8587089777,
    6: 12.4740076867,
    11: 168.8587089777,
    12: 192.4740076867
  };
  const result = calculatePlacidusIntermediateCusps(options);
  assert.equal(result.status, "solved");
  for (const house of [5, 6, 11, 12]) {
    const error = Math.abs(((result.cusps[house] - expected[house] + 540) % 360) - 180);
    assert.ok(error < 1e-5,
      "house " + house + " expected " + expected[house] + " got " + result.cusps[house]);
  }
});


test("Placidus house 11 agrees with published Swiss Ephemeris table controls", () => {
  // Independent published controls: Astrodienst, Swiss Ephemeris Table of Houses,
  // Placidus, northern hemisphere, page 66 (PDF page index 65),
  // https://www.astro.com/swisseph/ae/htn_P_e.pdf
  // The table uses ARMC/LST 0° and mean-ecliptic obliquity 23°26'21"
  // (23.4391666667°); values are rounded to the nearest arcminute.
  const controls = [
    { latitude: 20, cusp11: 33 + 49 / 60 }, // 3°49' Taurus
    { latitude: 45, cusp11: 37 + 7 / 60 }   // 7°07' Taurus
  ];
  for (const control of controls) {
    const result = calculatePlacidusIntermediateCusps({
      localSiderealTime: 0,
      geographicLatitude: control.latitude,
      obliquity: 23 + 26 / 60 + 21 / 3600,
      samples: 2880
    });
    assert.equal(result.status, "solved", "latitude " + control.latitude);
    const error = Math.abs(((result.cusps[11] - control.cusp11 + 540) % 360) - 180);
    assert.ok(error <= 0.01,
      "published cusp 11 at latitude " + control.latitude +
      ": expected " + control.cusp11 + ", got " + result.cusps[11]);
  }
});


test("Placidus eastern nocturnal cusps occupy the correct quadrant and temporal fractions", () => {
  for (const geographicLatitude of [-55, -35, -15, 15, 35, 55]) {
    for (const localSiderealTime of [0, 73.25, 137.2, 228.6, 319.9]) {
      const result = calculatePlacidusIntermediateCusps({
        localSiderealTime, geographicLatitude, obliquity: 23.4392911, samples: 2880
      });
      assert.equal(result.status, "solved",
        "latitude " + geographicLatitude + ", LST " + localSiderealTime);
      for (const [house, target] of [[2, 5 / 6], [3, 2 / 3]]) {
        const p = calculateLocalSphericalPosition({
          longitude: result.cusps[house], obliquity: 23.4392911,
          localSiderealTime, geographicLatitude
        });
        assert.equal(p.semiArcType, "nocturnal");
        assert.ok(p.hourAngle < -p.diurnalSemiArc && p.hourAngle > -180);
        assert.ok(Math.abs(p.temporalFraction - target) < 1e-8);
      }
      for (const [a, b] of [[2, 8], [3, 9], [5, 11], [6, 12]]) {
        assert.ok(Math.abs(Math.abs(((result.cusps[b] - result.cusps[a] + 540) % 360) - 180) - 180) < 1e-10);
      }
    }
  }
});


test("high-latitude boundary never returns partial or non-finite cusp sets", () => {
  for (const geographicLatitude of [-65.9, -65, 65, 65.9]) {
    for (const localSiderealTime of [0, 30, 90, 150, 210, 270, 330]) {
      const result = calculatePlacidusIntermediateCusps({
        localSiderealTime,
        geographicLatitude,
        obliquity: 23.4392911,
        samples: 720
      });
      assert.ok(["solved", "incomplete"].includes(result.status));
      if (result.status === "incomplete") {
        assert.equal(result.cusps, null);
        assert.ok(Object.values(result.diagnostics).some(item => item.status !== "solved"));
      } else {
        assert.deepEqual(Object.keys(result.cusps).sort(), ["11", "12", "2", "3", "5", "6", "8", "9"]);
        for (const value of Object.values(result.cusps)) {
          assert.ok(Number.isFinite(value) && value >= 0 && value < 360);
        }
      }
    }
  }
});

test("Placidus solver rejects both sides of its documented latitude boundary", () => {
  for (const geographicLatitude of [-90, -66, 66, 90]) {
    assert.throws(
      () => calculatePlacidusIntermediateCusps({ ...base, geographicLatitude }),
      /широтами/
    );
  }
});

test("normalizes sidereal time without changing the Placidus cusp solution", () => {
  const positive = calculatePlacidusIntermediateCusps({ ...base, localSiderealTime: 73.25 });
  const wrapped = calculatePlacidusIntermediateCusps({ ...base, localSiderealTime: 433.25 });
  const negative = calculatePlacidusIntermediateCusps({ ...base, localSiderealTime: -286.75 });
  assert.equal(positive.status, "solved");
  assert.equal(wrapped.status, "solved");
  assert.equal(negative.status, "solved");
  for (const house of [2, 3, 5, 6, 8, 9, 11, 12]) {
    for (const candidate of [wrapped, negative]) {
      const error = Math.abs(((candidate.cusps[house] - positive.cusps[house] + 540) % 360) - 180);
      assert.ok(error < 1e-7, "house " + house);
    }
  }
});


test("high-latitude Placidus cusps agree with published Astrodienst table rows at 60N and 65N", () => {
  // Astrodienst, Swiss Ephemeris Table of Houses, Placidus, northern
  // hemisphere, PDF page 2, first block (ARMC/LST 0 degrees).
  // Values are printed to the nearest arcminute; convert Taurus longitudes
  // to absolute ecliptic longitude by adding 30 degrees.
  // https://www.astro.com/swisseph/ae/hcn_P_e.pdf#page=2
  const controls = [
    {
      latitude: 60,
      expected: {
        11: 11 + 57 / 60,
        12: 30 + 2 + 13 / 60,
        2: 30 + 17 + 1 / 60,
        3: 30 + 4 + 3 / 60
      }
    },
    {
      latitude: 65,
      expected: {
        11: 15 + 38 / 60,
        12: 30 + 12 + 10 / 60,
        2: 30 + 20 + 24 / 60,
        3: 30 + 5 + 15 / 60
      }
    }
  ];
  const obliquity = 23 + 26 / 60 + 21 / 3600;
  for (const control of controls) {
    const result = calculatePlacidusIntermediateCusps({
      localSiderealTime: 0,
      geographicLatitude: control.latitude,
      obliquity,
      samples: 5760
    });
    assert.equal(result.status, "solved", "latitude " + control.latitude);
    for (const house of [2, 3, 11, 12]) {
      const errorArcminutes = Math.abs(
        ((result.cusps[house] - control.expected[house] + 540) % 360) - 180
      ) * 60;
      assert.ok(errorArcminutes <= 1.1,
        "published cusp " + house + " at " + control.latitude + "N: expected " +
        control.expected[house] + ", got " + result.cusps[house] +
        " (residual " + errorArcminutes + " arcmin)");
    }
  }
});
