import { z } from "zod";
import { BillSchema, HistoryPointSchema, TariffSchema, UTILITIES } from "../../lib/schema";

export const Tolerance = z.number().min(0).max(100).optional();
export const BillRequest = z.object({ bill: BillSchema, tariff: TariffSchema.nullish(), tolerance: Tolerance });
export const ForecastRequest = z.object({ history: z.array(HistoryPointSchema).max(2000), utility: z.enum(UTILITIES), tariff: TariffSchema.nullish(), sanctionedLoadKw: z.number().min(0).max(100000).nullish() });
export const CompareRequest = z.object({ bill: BillSchema, tariff: TariffSchema });
export const ReportRequest = z.object({ bill: BillSchema, history: z.array(HistoryPointSchema).max(2000).optional(), tariff: TariffSchema.nullish() });
export const ComplaintRequest = z.object({
  bill: BillSchema,
  tariff: TariffSchema.nullish(),
  includeIds: z.array(z.string().max(80)).max(30).optional(),
  providerName: z.string().max(160).optional(),
  complainant: z.object({ name: z.string().max(120).optional(), address: z.string().max(300).optional(), contact: z.string().max(120).optional() }).default({}),
  requestedAction: z.string().max(800).optional(),
});
