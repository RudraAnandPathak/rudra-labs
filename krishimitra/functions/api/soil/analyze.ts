import { calcRoute } from "../../_lib/calc";
import { SoilBody } from "../../../lib/schemas";
import { analyzeSoil, type SoilInput } from "../../../lib/soil";
import { cropById } from "../../../lib/data/crops";
const r = calcRoute("soil", SoilBody, (i) => analyzeSoil(i.values as SoilInput, i.cropIds.map((id) => cropById(id)!).filter(Boolean)));
export const onRequestPost = r.onRequestPost;
export const onRequest = r.onRequest;
