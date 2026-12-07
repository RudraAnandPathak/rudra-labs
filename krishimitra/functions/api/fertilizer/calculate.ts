import { calcRoute } from "../../_lib/calc";
import { FertilizerBody } from "../../../lib/schemas";
import { calculateFertilizer } from "../../../lib/fertilizer";
import type { Nutrient } from "../../../lib/data/fertilizers";
const r = calcRoute("fertilizer", FertilizerBody, (i) =>
  calculateFertilizer({
    area: i.area, requirementKgPerHa: i.requirementKgPerHa as Partial<Record<Nutrient, number>>, recommendationSource: i.recommendationSource, sourceNote: i.sourceNote,
    products: i.products.map((p) => ({ productId: p.productId, covers: p.covers as Nutrient, custom: p.custom ? { name: p.custom.name, composition: p.custom.composition as Partial<Record<Nutrient, number>> } : undefined })),
  }),
);
export const onRequestPost = r.onRequestPost;
export const onRequest = r.onRequest;
