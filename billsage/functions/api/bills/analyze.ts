import type { Env } from "../../_lib/env";
import { handle, json, methodNotAllowed, readBody } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { BillRequest } from "../../_lib/schemas";
import { verifyBill } from "../../../lib/verify";
import { composition } from "../../../lib/analytics";
import { glossaryFor, explainCategory } from "../../../lib/glossary";
import { sum, r2 } from "../../../lib/money";

/** Breakdown, plain-language explanations and verification for one bill. All figures are computed here, not by AI. */
export const onRequestPost: PagesFunction<Env> = handle(async ({ request, env }) => {
  const { bill, tariff, tolerance } = await readBody(request, BillRequest, 400_000);
  await rateLimit(env, request, "calc", 240, 600);
  const verification = verifyBill(bill, { tariff: tariff ?? undefined, tolerance });
  const current = bill.charges.filter((c) => c.category !== "previous_dues");
  const total = r2(sum(current.map((c) => c.amount)));
  const lines = current.map((c) => ({ id: c.id, label: c.label, category: c.category, amount: c.amount, share: total > 0 && c.amount > 0 ? c.amount / total : 0, explanation: explainCategory(c.category), quantity: c.quantity ?? null, rate: c.rate ?? null, rateUnit: c.rateUnit ?? null }));
  const prev = bill.charges.filter((c) => c.category === "previous_dues");
  return json({
    ok: true,
    breakdown: { lines, composition: composition([bill]), currentChargesTotal: total, previousDues: r2(sum(prev.map((c) => c.amount))), perUnit: bill.unitsConsumed ? r2(total / bill.unitsConsumed) : null },
    verification,
    glossary: glossaryFor(bill.utility),
  });
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("POST");
