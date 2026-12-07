import type { Env } from "../../_lib/env";
import { handle, json, methodNotAllowed, readBody } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { CompareRequest } from "../../_lib/schemas";
import { verifyBill } from "../../../lib/verify";
import { computeTariff } from "../../../lib/tariff";

/** Compares a bill with a tariff the user configured or imported. Differences are always labelled unverified. */
export const onRequestPost: PagesFunction<Env> = handle(async ({ request, env }) => {
  const { bill, tariff } = await readBody(request, CompareRequest, 400_000);
  await rateLimit(env, request, "calc", 240, 600);
  if (bill.unitsConsumed == null) return json({ ok: true, status: "unavailable", reason: "The bill has no units consumed, so a tariff cannot be applied.", findings: [], computed: null });
  const computed = computeTariff(tariff, { units: bill.unitsConsumed, sanctionedLoadKw: bill.sanctionedLoadKw });
  const findings = verifyBill(bill, { tariff }).findings.filter((f) => f.check === "tariff");
  return json({ ok: true, status: "compared", tariff: { name: tariff.name, source: tariff.source }, computed, findings, label: "Compared with a tariff that is not verified against the provider's current order." });
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("POST");
