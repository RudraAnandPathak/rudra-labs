import { describe, expect, it } from "vitest";
import { anchor, cableLinks, greatCircle } from "../../src/lib/geo";
import type { Country } from "../../src/lib/shared/types";

describe("schematic geometry", () => {
  it("great-circle endpoints match and longitudes are continuous across the antimeridian", () => {
    const line = greatCircle([170, 10], [-170, 10], 10);
    expect(line[0][0]).toBeCloseTo(170, 6);
    expect(line[line.length - 1][0]).toBeCloseTo(190, 6); // unwrapped −170
    for (let i = 1; i < line.length; i++) expect(Math.abs(line[i][0] - line[i - 1][0])).toBeLessThan(180);
  });
  it("London–New York arc bends north of both endpoints", () => {
    const line = greatCircle([-0.13, 51.5], [-74, 40.7], 20);
    expect(Math.max(...line.map(p => p[1]))).toBeGreaterThan(51.5);
  });
  it("anchors on the capital, else centroid, and skips unknown countries", () => {
    const a = { iso3: "AAA", lon: 1, lat: 2, centroid: [5, 6] } as unknown as Country;
    const b = { iso3: "BBB", lon: null, lat: null, centroid: [7, 8] } as unknown as Country;
    expect(anchor(a)).toEqual([1, 2]);
    expect(anchor(b)).toEqual([7, 8]);
    const fc = cableLinks({ cables: [], per_country: {}, links: [{ a: "AAA", b: "BBB", n: 2 }, { a: "AAA", b: "ZZZ", n: 1 }] }, new Map([["AAA", a], ["BBB", b]]));
    expect(fc.features.length).toBe(1);
    expect(fc.features[0].properties).toMatchObject({ a: "AAA", b: "BBB", n: 2 });
  });
});
