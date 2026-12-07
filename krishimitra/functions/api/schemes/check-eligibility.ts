import { calcRoute } from "../../_lib/calc";
import { EligibilityBody } from "../../../lib/schemas";
import { checkEligibility, ELIGIBILITY_DISCLAIMER } from "../../../lib/schemes";
const r = calcRoute("eligibility", EligibilityBody, (i) => ({ checks: checkEligibility(i), disclaimer: ELIGIBILITY_DISCLAIMER }));
export const onRequestPost = r.onRequestPost;
export const onRequest = r.onRequest;
