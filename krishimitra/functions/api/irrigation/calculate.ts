import { calcRoute } from "../../_lib/calc";
import { IrrigationBody } from "../../../lib/schemas";
import { calculateIrrigation } from "../../../lib/irrigation";
import type { SoilType } from "../../../lib/data/crops";
const r = calcRoute("irrigation", IrrigationBody, (i) => calculateIrrigation({ ...i, soilType: i.soilType as SoilType }));
export const onRequestPost = r.onRequestPost;
export const onRequest = r.onRequest;
