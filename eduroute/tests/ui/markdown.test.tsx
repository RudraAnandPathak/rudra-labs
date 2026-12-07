import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Markdown } from "../../src/components/Markdown";

describe("counselor markdown is safe", () => {
  it("does not render raw HTML or script-style links from model output", () => {
    const { container } = render(<Markdown text={'<img src=x onerror=alert(1)> [click](javascript:alert(1)) <script>alert(1)</script> ok'} />);
    expect(container.querySelector("img, script")).toBeNull();
    const a = container.querySelector("a"); expect(a === null || !/^javascript:/i.test(a.getAttribute("href") ?? "")).toBe(true);
    expect(screen.getByText(/ok/)).toBeTruthy();
  });
  it("opens external links safely", () => {
    const { container } = render(<Markdown text="[site](https://example.org)" />);
    const a = container.querySelector("a")!; expect(a.getAttribute("rel")).toContain("noopener"); expect(a.getAttribute("target")).toBe("_blank");
  });
});
