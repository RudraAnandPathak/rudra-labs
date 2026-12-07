import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../src/App";
import { loadStaticDataset } from "../helpers/d1";

const dataset = loadStaticDataset();
let counselorImpl: (body: any) => Response | Promise<Response>;
function mockFetch() {
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const u = String(url);
    if (u.includes("dataset.json")) return new Response(JSON.stringify(dataset), { status: 200 });
    if (u.includes("/api/health")) return new Response(JSON.stringify({ ok: true, ai: { configured: true, provider: "Google Gemini", model: "m" } }), { status: 200 });
    if (u.includes("/api/counselor")) return counselorImpl(JSON.parse(String(init?.body)));
    return new Response("{}", { status: 404 });
  }));
}
const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
beforeEach(() => { localStorage.clear(); mockFetch(); counselorImpl = () => new Response(JSON.stringify({ error: { message: "no" } }), { status: 500 }); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("data loading", () => {
  it("shows a retryable error state when the dataset cannot load", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("x", { status: 500 })));
    renderAt("/");
    expect(await screen.findByText(/data could not be loaded/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /try again|retry/i })).toBeInTheDocument();
  });
});

describe("overview and navigation", () => {
  it("renders the app with primary navigation and no login", async () => {
    renderAt("/");
    expect(await screen.findAllByRole("link", { name: /universities/i })).not.toHaveLength(0);
    for (const name of [/scholarships/i, /compare/i, /profile analyzer|analyzer/i, /planner/i, /counselor/i, /about/i]) expect(screen.getAllByRole("link", { name }).length).toBeGreaterThan(0);
    expect(screen.queryByText(/log in|sign in|sign up/i)).toBeNull();
  });
  it("shows a 404 page for unknown routes", async () => { renderAt("/nowhere"); expect(await screen.findByText(/not found|can.t find|doesn.t exist/i)).toBeInTheDocument(); });
});

describe("university explorer", () => {
  it("lists universities and filters by search text", async () => {
    renderAt("/universities"); const box = await screen.findByLabelText("Search"); const before = document.querySelectorAll("a[href^='/universities/']").length;
    expect(before).toBeGreaterThan(20);
    fireEvent.change(box, { target: { value: "Toronto" } });
    await waitFor(() => { const links = [...document.querySelectorAll("a[href^='/universities/']")]; expect(links.length).toBeGreaterThan(0); expect(links.length).toBeLessThan(before); expect(links.some((a) => /toronto/i.test(a.textContent ?? ""))).toBe(true); });
  });
  it("shows an empty state when nothing matches", async () => {
    renderAt("/universities"); fireEvent.change(await screen.findByLabelText("Search"), { target: { value: "zzzzqqqq" } });
    expect(await screen.findByText(/no universities|nothing matches|no results/i)).toBeInTheDocument();
  });
  it("sorts by name in both directions", async () => {
    renderAt("/universities"); const sort = await screen.findByLabelText("Sort by"); fireEvent.change(sort, { target: { value: "name" } });
    const names = () => [...document.querySelectorAll("a[href^='/universities/']")].map((a) => a.textContent ?? "").filter(Boolean);
    await waitFor(() => expect(names().length).toBeGreaterThan(5)); const asc = names();
    fireEvent.click(screen.getByRole("button", { name: /sort direction/i })); await waitFor(() => expect(names()[0]).not.toBe(asc[0]));
  });
});

describe("university detail", () => {
  it("shows sourced facts with a source link and marks missing data as unavailable", async () => {
    renderAt("/universities/toronto"); expect(await screen.findByRole("heading", { level: 1, name: /toronto/i })).toBeInTheDocument();
    expect(document.querySelector("a[href^='https://']")).not.toBeNull(); expect(screen.getAllByText(/information unavailable/i).length).toBeGreaterThan(0);
  });
  it("shows a not-found state for an unknown id", async () => { renderAt("/universities/does-not-exist"); expect((await screen.findAllByText(/not found|could not find|no university/i)).length).toBeGreaterThan(0); });
});

describe("scholarships", () => {
  it("lists scholarships and opens a detail page with its source", async () => {
    renderAt("/scholarships"); const link = await screen.findByRole("link", { name: /rhodes/i }); fireEvent.click(link);
    expect(await screen.findByRole("heading", { level: 1, name: /rhodes/i })).toBeInTheDocument(); expect(document.querySelector("a[href^='https://']")).not.toBeNull();
  });
});

describe("compare", () => {
  it("compares selected universities from the URL and caps the selection at four", async () => {
    renderAt("/compare?ids=toronto,mit,tum,delft,lund"); expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
    await waitFor(() => expect(document.querySelectorAll("thead th").length).toBeLessThanOrEqual(5)); expect(screen.queryByText(/lund/i, { selector: "th *" })).toBeNull();
  });
});

describe("profile analyzer", () => {
  it("runs a check and never promises admission", async () => {
    renderAt("/analyzer"); const form = await screen.findByRole("form", { name: /your profile/i });
    fireEvent.submit(form); expect(await screen.findByText(/competitive profile assessment/i)).toBeInTheDocument();
    expect(screen.getAllByText(/does not|no guarantee|cannot predict|not a prediction/i).length).toBeGreaterThan(0); expect(screen.queryByText(/\d+%\s*(chance|probability)/i)).toBeNull();
  });
});

describe("application planner", () => {
  it("adds an application with a sourced deadline and keeps it after a reload", async () => {
    const first = renderAt("/planner"); const form = await screen.findByRole("form", { name: /add application/i });
    expect(screen.getByText(/no applications yet/i)).toBeInTheDocument();
    fireEvent.change(within(form).getByLabelText("University"), { target: { value: "toronto" } }); fireEvent.change(within(form).getByLabelText("Level"), { target: { value: "bachelors" } });
    fireEvent.submit(form); await waitFor(() => expect(screen.queryByText(/no applications yet/i)).toBeNull());
    const stored = JSON.parse(localStorage.getItem("eduroute:v1:applications") ?? "[]"); expect(stored).toHaveLength(1); expect(stored[0]).toMatchObject({ universityId: "toronto", status: "interested" });
    first.unmount(); renderAt("/planner"); await screen.findByRole("form", { name: /add application/i }); expect(screen.queryByText(/no applications yet/i)).toBeNull();
  });
  it("ignores corrupt stored data instead of crashing", async () => { localStorage.setItem("eduroute:v1:applications", "{broken"); renderAt("/planner"); expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument(); });
});

describe("AI counselor page", () => {
  const ask = async (q: string) => { renderAt("/counselor"); const box = await screen.findByLabelText("Your question"); await userEvent.type(box, q); await userEvent.click(screen.getByRole("button", { name: "Send question" })); };
  it("displays a Gemini answer with its sources", async () => {
    counselorImpl = () => new Response(JSON.stringify({ answer: "Toronto lists English minimums [S1].", mode: "gemini", notice: null, sources: [{ ref: "S1", title: "Admission requirements", organization: "University of Toronto", url: "https://future.utoronto.ca/", verifiedOn: "2026-11-30", kind: "official" }], matchedRecords: ["Toronto"] }), { status: 200 });
    await ask("English requirements at Toronto?"); expect(await screen.findByText(/Toronto lists English minimums/)).toBeInTheDocument(); expect(await screen.findByRole("link", { name: /Admission requirements|future\.utoronto/i })).toHaveAttribute("href", "https://future.utoronto.ca/");
  });
  it("shows the fallback notice when the AI is unavailable", async () => {
    counselorImpl = () => new Response(JSON.stringify({ answer: "From the records: IELTS 6.5.", mode: "records", notice: "Gemini quota was reached. EduRoute is showing the matching records instead.", sources: [], matchedRecords: [] }), { status: 200 });
    await ask("IELTS at Toronto?"); expect(await screen.findByText(/quota was reached/i)).toBeInTheDocument(); expect(screen.getByText(/From the records/)).toBeInTheDocument();
  });
  it("answers from in-browser records, clearly labelled, when the API is unreachable", async () => {
    counselorImpl = () => { throw new TypeError("network"); };
    await ask("What are the English test requirements at the University of Toronto?"); expect(await screen.findByText(/could not be reached/i)).toBeInTheDocument();
  });
  it("shows the rate-limit message", async () => {
    counselorImpl = () => new Response(JSON.stringify({ error: { message: "Too many questions. Try again in 30 seconds." } }), { status: 429, headers: { "retry-after": "30" } });
    await ask("IELTS at Toronto?"); expect(await screen.findByText(/too many questions/i)).toBeInTheDocument();
  });
  it("keeps the send button disabled for an empty question", async () => { renderAt("/counselor"); await screen.findByLabelText("Your question"); expect(screen.getByRole("button", { name: "Send question" })).toBeDisabled(); });
});

describe("global search", () => {
  it("supports keyboard navigation and Enter to open results", async () => {
    renderAt("/"); const box = (await screen.findAllByLabelText("Search EduRoute"))[0]; await userEvent.type(box, "Toronto");
    await waitFor(() => expect(screen.getAllByRole("option").length).toBeGreaterThan(0)); await userEvent.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(screen.queryAllByLabelText("Search EduRoute").length).toBeGreaterThan(0));
  });
});

describe("error boundary", () => {
  it("contains a crashing page instead of blanking the app", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const { ErrorBoundary } = await import("../../src/components/ErrorBoundary"); const Boom = () => { throw new Error("boom"); };
    render(<ErrorBoundary><Boom /></ErrorBoundary>); expect(await screen.findByRole("alert")).toBeInTheDocument(); err.mockRestore();
  });
});
