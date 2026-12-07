import { describe, expect, it } from "vitest";
import { dateLabel, displayStatus } from "../../src/lib/sourceStatus";

describe("source status", () => {
  it("never treats an official source as verified automatically", () => {
    expect(displayStatus({ verificationStatus: "partially_verified", verifiedOn: "2026-11-30" }, "2026-12-01")).toBe("Partially verified");
    expect(displayStatus({ verificationStatus: "awaiting_verification", verifiedOn: "2026-11-30" }, "2026-12-01")).toBe("Unverified");
    expect(displayStatus({ verificationStatus: "reference_only", verifiedOn: "2026-11-30" }, "2026-12-01")).toBe("Reference only");
    expect(displayStatus({ verificationStatus: "verified", verifiedOn: "2026-11-30" }, "2026-12-01")).toBe("Verified");
  });
  it("marks records older than a year as outdated", () => {
    expect(displayStatus({ verificationStatus: "verified", verifiedOn: "2025-01-01" }, "2026-11-30")).toBe("Outdated");
  });
  it("labels the date as read unless the source is verified", () => {
    expect(dateLabel({ verificationStatus: "partially_verified" })).toBe("read");
    expect(dateLabel({ verificationStatus: "verified" })).toBe("verified");
  });
});
