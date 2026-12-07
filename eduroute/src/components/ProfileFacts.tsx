import { useData } from "./DataContext";
import { Prov } from "./ui";
import { longDate } from "../lib/format-ntu";
import { FACT_CATEGORIES, type Fact } from "../lib/types";

const TITLES: Record<string, string> = {
  overview: "Overview", history: "History", location: "Location", campus: "Campus", structure: "Structure", programmes: "Programmes", curriculum: "Curriculum", admissions: "Admissions",
  india: "For applicants from India", english: "English language", tests: "Tests", documents: "Documents", deadlines: "Dates", fees: "Fees", scholarships: "Scholarships",
  financial_aid: "Financial aid", accommodation: "Accommodation", student_life: "Student life", clubs: "Clubs", sports: "Sports", food: "Food", transport: "Getting around",
  healthcare: "Health", support: "Support", research: "Research", partnerships: "Partnerships", exchange: "Exchange", internships: "Internships", careers: "Careers",
  ranking: "Rankings reported by the university", accreditation: "Accreditation", facilities: "Facilities", contact: "Contact",
};

export function ProfileFacts({ universityId }: { universityId: string }) {
  const { index } = useData();
  const facts = (index.factsByUni.get(universityId) ?? []).filter((f) => !f.programId || true);
  if (!facts.length) return <p className="p-5 text-sm text-muted">No researched profile records yet. Information unavailable.</p>;
  const groups = FACT_CATEGORIES.map((c) => ({ c, rows: facts.filter((f: Fact) => f.category === c) })).filter((g) => g.rows.length);
  return (
    <div className="space-y-6 p-5">
      {groups.map(({ c, rows }) => (
        <div key={c}>
          <h3 className="text-base font-semibold">{TITLES[c] ?? c}</h3>
          <dl className="mt-2 space-y-3">
            {rows.map((f) => { const s = index.sourceById.get(f.sourceId); const miss = f.description.startsWith("Information unavailable");
              return (
                <div key={f.id} className="rule-row">
                  <dt className="flex flex-wrap items-center gap-2 font-medium">{f.title}{f.academicYear && <span className="chip chip-blue">{f.academicYear}</span>}{s && <Prov kind={miss ? "unavailable" : s.kind} />}{f.conflict && <span className="chip chip-warn">Conflicting sources</span>}</dt>
                  <dd className="mt-1 text-[.95rem]">{f.description}</dd>
                  {s && <dd className="mt-1 text-xs text-muted"><a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a> · read {longDate(f.accessedOn)} · {s.verificationStatus.replace(/_/g, " ")}</dd>}
                </div>
              ); })}
          </dl>
        </div>
      ))}
    </div>
  );
}
