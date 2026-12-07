import { calcRoute } from "../../_lib/calc";
import { FarmBody } from "../../../lib/schemas";
import { areaInAll } from "../../../lib/units";
import { regionTier } from "../../../lib/data/states";
import { AREA_UNITS } from "../../../lib/units";
const r = calcRoute("farm", FarmBody, (i) => {
  const a = areaInAll(i.area);
  const unit = AREA_UNITS.find((u) => u.id === i.area.unit)!;
  return { profile: i, area: { squareMetres: Math.round(a.m2), hectare: Number(a.hectare.toFixed(4)), acre: Number(a.acre.toFixed(4)), unitNote: unit.explain }, regionTier: regionTier(i.state) };
});
export const onRequestPost = r.onRequestPost;
export const onRequest = r.onRequest;
