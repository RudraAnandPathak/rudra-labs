// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import CountryPicker from "../../src/components/CountryPicker";
import { Legend, Segmented, SourceLine } from "../../src/components/ui";
import { popupEl } from "../../src/components/mapUtils";
import type { Country } from "../../src/lib/shared/types";

vi.mock("../../src/components/Chart", async () => {
  const React = await import("react");
  const Chart = React.forwardRef((p: { ariaLabel: string }, ref) => { React.useImperativeHandle(ref, () => ({ toPng: () => null, toJpeg: () => null })); return React.createElement("div", { role: "img", "aria-label": p.ariaLabel }); });
  return { default: Chart, axis: (x: object = {}) => ({ axisLabel: {}, ...x }), chartBase: {} };
});

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const C = (iso3: string, name: string) => ({ iso3, iso2: iso3.slice(0, 2), name, region: "", income: "", capital: null, lon: null, lat: null, in_map: true }) as Country;
const countries = [C("IND", "India"), C("IDN", "Indonesia"), C("NGA", "Nigeria"), C("BRA", "Brazil")];

/** Serve /data/* from public/ so pages run against the real snapshots. */
function serveData() {
  vi.stubGlobal("fetch", vi.fn(async (u: string | URL) => {
    const path = String(u);
    if (path.startsWith("/data/")) return new Response(readFileSync(`public${path}`), { headers: { "content-type": "application/json" } });
    return new Response("not found", { status: 404, headers: { "content-type": "text/html" } });
  }));
}

describe("CountryPicker", () => {
  it("filters, selects with the keyboard and removes chips", () => {
    const onChange = vi.fn();
    const { rerender } = render(<CountryPicker countries={countries} value={[]} onChange={onChange} />);
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "in" } });
    const opts = screen.getAllByRole("option").map(o => o.textContent);
    expect(opts[0]).toContain("India"); // starts-with matches first
    expect(opts.join()).not.toContain("Brazil");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith(["IDN"]);
    rerender(<CountryPicker countries={countries} value={["IDN", "NGA"]} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove Nigeria" }));
    expect(onChange).toHaveBeenLastCalledWith(["IDN"]);
  });
  it("disables input at the maximum", () => {
    render(<CountryPicker countries={countries} value={["IND", "BRA"]} onChange={() => undefined} max={2} />);
    expect((screen.getByRole("combobox") as HTMLInputElement).disabled).toBe(true);
  });
});

describe("UI primitives", () => {
  it("Segmented is a radio group", () => {
    const onChange = vi.fn();
    render(<Segmented label="Mode" value="a" onChange={onChange} options={[{ value: "a", label: "A" }, { value: "b", label: "B" }]} />);
    expect(screen.getByRole("radio", { name: "A" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("radio", { name: "B" }));
    expect(onChange).toHaveBeenCalledWith("b");
  });
  it("SourceLine links to the provider with licence and date", () => {
    render(<SourceLine sources={[{ name: "x", provider: "World Bank", origin_url: "https://data.worldbank.org", license: "CC BY 4.0", collected_at: "2026-11-26", delivery: "snapshot" }]} />);
    const a = screen.getByRole("link", { name: "World Bank" });
    expect(a.getAttribute("rel")).toContain("noopener");
    expect(document.body.textContent).toContain("collected 26 Nov 2026");
  });
  it("Legend shows the missing-data swatch", () => {
    render(<Legend stops={[[0, "#000"], [100, "#fff"]]} unit="%" />);
    expect(screen.getByText(/No data in window/)).toBeTruthy();
  });
  it("map popups render text, never HTML, and only allow https links", () => {
    const el = popupEl("<img src=x onerror=alert(1)>", [["k", "<b>v</b>"]], { label: "x", url: "javascript:alert(1)" });
    expect(el.querySelector("img")).toBeNull();
    expect(el.querySelector("b")).toBeNull();
    expect(el.textContent).toContain("<img src=x");
    expect(el.querySelector("a")).toBeNull();
    expect(popupEl("t", [], { label: "w", url: "https://www.wikidata.org/wiki/Q1" }).querySelector("a")?.getAttribute("rel")).toBe("noopener noreferrer");
  });
});

describe("pages against real snapshots", () => {
  it("Report Studio builds a sourced preview and CSV", async () => {
    serveData();
    const { default: Reports } = await import("../../src/pages/Reports");
    render(<MemoryRouter initialEntries={["/reports?c=KEN,ETH"]}><Reports /></MemoryRouter>);
    const gen = await screen.findByRole("button", { name: "Generate preview" }, { timeout: 10000 });
    fireEvent.click(gen);
    const article = await screen.findByRole("article", { name: "Report preview" });
    expect(article.textContent).toContain("Infrastructure report: Kenya, Ethiopia");
    expect(article.textContent).toMatch(/Observations \(computed from the data\)/);
    expect(article.textContent).toMatch(/collected 26 Nov 2026/);
    expect(article.textContent).toMatch(/Limitations/);
    expect(screen.getAllByRole("img").length).toBeGreaterThanOrEqual(5);
    const created: Blob[] = [];
    URL.createObjectURL = vi.fn((b: Blob) => { created.push(b); return "blob:x"; }) as never;
    URL.revokeObjectURL = vi.fn();
    const downloads: string[] = [];
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) { downloads.push(this.download); });
    fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));
    expect(downloads).toHaveLength(1);
    expect(downloads[0]).toMatch(/\.csv$/);
    clickSpy.mockRestore();
    const csv = await created[0].text();
    expect(csv.split("\r\n")[0]).toBe("indicator,unit,iso3,country,first_year,first_value,last_year,last_value,change,source,source_url,collected");
    expect(csv).toContain("KEN,Kenya");
  });

  it("Report Studio reports a validation error instead of crashing", async () => {
    serveData();
    const { default: Reports } = await import("../../src/pages/Reports");
    render(<MemoryRouter initialEntries={["/reports?c=KEN"]}><Reports /></MemoryRouter>);
    await screen.findByRole("button", { name: "Generate preview" }, { timeout: 10000 });
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2024" } });
    fireEvent.change(screen.getByLabelText("To"), { target: { value: "2010" } });
    fireEvent.click(screen.getByRole("button", { name: "Generate preview" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/start year/);
  });

  it("Research Assistant falls back to in-browser retrieval when the API is unreachable", async () => {
    serveData();
    const { askAssistant } = await import("../../src/lib/assistantClient");
    const a = await askAssistant("Compare electricity access in Kenya and Ethiopia", null, vi.fn().mockRejectedValue(new TypeError("offline")) as never);
    expect(a.mode).toBe("offline");
    expect(a.countries.sort()).toEqual(["Ethiopia", "Kenya"]);
    expect(a.answer).toMatch(/Kenya: Access to electricity was/);
    expect(a.notice).toMatch(/not reachable/);
  });

  it("Research Assistant surfaces 429 rate limiting instead of silently falling back", async () => {
    const { askAssistant } = await import("../../src/lib/assistantClient");
    const f = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: "slow down" }), { status: 429, headers: { "content-type": "application/json" } }));
    await expect(askAssistant("electricity in Kenya", null, f as never)).rejects.toThrow(/slow down/);
  });

  it("Accessibility Index ranks countries and shows experimental labelling", async () => {
    serveData();
    vi.doMock("../../src/components/MapView", () => ({ default: () => null }));
    const { default: Access } = await import("../../src/pages/Access");
    render(<MemoryRouter><Access /></MemoryRouter>);
    await screen.findByRole("heading", { name: "Ranking" }, { timeout: 10000 });
    expect(document.body.textContent).toMatch(/Experimental – not an official ranking/);
    const rows = screen.getAllByRole("row");
    expect(rows.length).toBeGreaterThan(30);
    await act(async () => { fireEvent.change(screen.getByLabelText(/Electricity access/), { target: { value: "0" } }); });
    await waitFor(() => expect(screen.getByText(/Δ vs equal weights/)).toBeTruthy());
  });
});
