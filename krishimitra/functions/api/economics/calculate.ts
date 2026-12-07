import { calcRoute } from "../../_lib/calc";
import { EconomicsBody } from "../../../lib/schemas";
import { calculateEconomics, type CostKey } from "../../../lib/economics";
const r = calcRoute("economics", EconomicsBody, (i) => calculateEconomics({ ...i, costs: i.costs as Partial<Record<CostKey, number>> }));
export const onRequestPost = r.onRequestPost;
export const onRequest = r.onRequest;
