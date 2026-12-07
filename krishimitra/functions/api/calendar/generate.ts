import { calcRoute } from "../../_lib/calc";
import { CalendarBody } from "../../../lib/schemas";
import { generateCalendar, CalendarInputError } from "../../../lib/calendar";
import { HttpError } from "../../_lib/http";
const r = calcRoute("calendar", CalendarBody, (i) => {
  try { return generateCalendar(i.cropId, i.sowingDate, i.durationDays); } catch (e) { if (e instanceof CalendarInputError) throw new HttpError(422, "invalid_input", e.message); throw e; }
});
export const onRequestPost = r.onRequestPost;
export const onRequest = r.onRequest;
