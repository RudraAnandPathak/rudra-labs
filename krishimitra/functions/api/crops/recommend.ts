import { calcRoute } from "../../_lib/calc";
import { AdvisorBody } from "../../../lib/schemas";
import { advise } from "../../../lib/advisor";
import type { Season, SoilType } from "../../../lib/data/crops";
const r = calcRoute("crops", AdvisorBody, (i) => advise({ ...i, season: i.season as Season, soilType: i.soilType as SoilType }));
export const onRequestPost = r.onRequestPost;
export const onRequest = r.onRequest;
