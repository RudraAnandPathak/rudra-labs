import { validateDataset } from "../lib/data/validate";
import { SERVICES, SCHEMES, DEPARTMENTS, SOURCES, GRIEVANCE_CATEGORIES } from "../lib/data";

const findings = validateDataset();
const errors = findings.filter((f) => f.level === "error");
const warnings = findings.filter((f) => f.level === "warning");
for (const f of findings) console.log(`${f.level.toUpperCase().padEnd(7)} ${f.where}: ${f.message}`);
console.log(`\nDataset: ${SERVICES.length} services, ${SCHEMES.length} schemes, ${DEPARTMENTS.length} departments, ${GRIEVANCE_CATEGORIES.length} grievance routes, ${SOURCES.length} sources`);
console.log(`${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
