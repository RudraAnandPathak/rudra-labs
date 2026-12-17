import { json, bad, readJson, softLimit, loadAsset } from "../../_lib/http.js";
import { geminiJson } from "../../_lib/gemini.js";
import { track } from "../../_lib/track.js";
import { buildPlan } from "../../../public/assets/js/planner.js";

const SYSTEM = `You are a senior CBSE board-exam mentor: part examiner, part study coach.
You receive a student's self-rated chapter levels and a plan that was already calculated by a formula (priorities, hours, score estimates).
Your job is to EXPLAIN that plan in depth and make it actionable. Rules:
- Do not change or invent numbers. Use the numbers given (marks, hours, estimates). If you mention a score, use the given ranges.
- Be honest: if the target is unrealistic for the time left, say so kindly and say what is realistic.
- Be specific to each chapter: what exactly to study, how CBSE asks it, which mistakes cost marks.
- Simple, motivating, direct English for an Indian school student. No fluff, no generic advice like "stay positive".
- Never claim to know the actual exam paper.
- Return ONLY valid JSON in the requested shape.`;

// POST /api/boards/plan  { subjectId, ratings, daysLeft, hoursPerDay, target }
export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await readJson(request);
  } catch (e) {
    return bad(e.message);
  }
  const subjectId = String(body.subjectId || "");
  if (!/^c1[02]-[a-z]+$/.test(subjectId)) return bad("Unknown subject.");
  const subject = await loadAsset(env, request, `/data/cbse/${subjectId}.json`);
  if (!subject) return bad("Unknown subject.", 404);

  // Recompute on the server so the AI explains trusted numbers, not whatever the browser sent.
  const ratings = typeof body.ratings === "object" && body.ratings ? body.ratings : {};
  const plan = buildPlan(subject, ratings, body.daysLeft, body.hoursPerDay, body.target);

  if (!(await softLimit(request, "plan", 12, 3600))) {
    return json({ ok: false, plan, error: "You've generated many reports this hour. Your plan below is complete; the AI report will be available again shortly." }, 429);
  }

  const table = plan.chapters
    .map((c) => `#${c.rank} ${c.name} | unit: ${c.unit} | ~${c.marks} marks${c.estimated ? " (est.)" : ""} | level: ${c.levelLabel} | can gain ~${c.recoverable} | needs ~${c.hoursNeeded} h | allocated ${c.allocated} h (${c.coverage}% covered) | priority: ${c.priority}`)
    .join("\n");
  const patternText = subject.pattern.map((p) => `Section ${p.section}: ${p.count} × ${p.marks} — ${p.type}`).join("\n");

  const prompt = `Student: CBSE Class ${subject.class}, ${subject.name} (theory ${subject.theory} marks).
Days left: ${plan.daysLeft}. Hours per day for this subject: ${plan.hoursPerDay}. Total hours: ${plan.totalHours} (of which ${plan.revisionHours} h are reserved for practice papers and revision).
Hours needed to bring every chapter to "strong": ${plan.hoursNeededAll}. Time is ${plan.timeIsEnough ? "enough" : "NOT enough"} for everything.
Estimated theory score now: ${plan.currentEstimate.low}–${plan.currentEstimate.high} (mid ${plan.currentEstimate.mid}).
Estimated after following the plan: ${plan.projectedEstimate.low}–${plan.projectedEstimate.high} (mid ${plan.projectedEstimate.mid}).
${plan.target ? `Target: ${plan.target.marks}. Reachable with this plan: ${plan.target.reachable ? "yes" : "no"}. Gap: ${plan.target.gap}.` : "No target given."}
Chapters not fully covered in the time: ${plan.uncovered.length ? plan.uncovered.join(", ") : "none"}.

Chapter table (already ranked by marks gained per hour):
${table}

Paper design:
${patternText}

Return JSON with exactly this shape:
{
  "headline": "one sentence verdict",
  "diagnosis": "2 short paragraphs: where the student stands, what decides their score, the main risk",
  "targetCheck": "1 paragraph about the target (or a suggested realistic target if none was given)",
  "priorities": [ { "chapter": "exact chapter name", "why": "why it is ranked here, using its marks and level", "howToStudy": ["3-4 concrete steps"], "examAngle": "how CBSE usually asks it", "mistakes": ["1-2 mark-losing mistakes"] } ],
  "weeklyFocus": [ { "week": 1, "focus": "short title", "tasks": ["2-4 tasks"] } ],
  "sectionStrategy": [ { "section": "A", "advice": "how to attempt this section in the exam" } ],
  "ifShortOnTime": "what to cut or skim if time runs out, using the low-priority chapters",
  "finalWeek": ["4-6 items"],
  "examDay": ["4-6 items: time split, order of attempting, presentation"]
}
Include the top 6 chapters in "priorities" (in rank order), weeklyFocus for up to ${Math.min(8, plan.schedule.weeks.length || 1)} weeks, and one sectionStrategy item per section.`;

  track(env, request, "plan_generate", "boards", subjectId);
  const ai = await geminiJson(env, { system: SYSTEM, prompt, temperature: 0.45, maxOutputTokens: 8192 });
  if (!ai.ok) {
    console.error("gemini plan failed:", ai.error);
    track(env, request, "ai_plan_fail", "boards", subjectId);
    return json({ ok: false, plan, error: "The AI report is busy right now — your full plan is ready below. Try the AI report again in a minute." }, 503);
  }
  track(env, request, "ai_plan_ok", "boards", subjectId);
  return json({ ok: true, plan, report: sanitize(ai.data), model: ai.model });
}

const str = (x, n = 1200) => (typeof x === "string" ? x.slice(0, n) : "");
const list = (x, n, m = 400) => (Array.isArray(x) ? x.slice(0, n).map((v) => str(v, m)).filter(Boolean) : []);

function sanitize(d) {
  return {
    headline: str(d.headline, 300),
    diagnosis: str(d.diagnosis, 2000),
    targetCheck: str(d.targetCheck, 1200),
    priorities: (Array.isArray(d.priorities) ? d.priorities.slice(0, 8) : []).map((p) => ({
      chapter: str(p.chapter, 160),
      why: str(p.why, 600),
      howToStudy: list(p.howToStudy, 6),
      examAngle: str(p.examAngle, 500),
      mistakes: list(p.mistakes, 4),
    })),
    weeklyFocus: (Array.isArray(d.weeklyFocus) ? d.weeklyFocus.slice(0, 10) : []).map((w) => ({
      week: Number(w.week) || null,
      focus: str(w.focus, 160),
      tasks: list(w.tasks, 6),
    })),
    sectionStrategy: (Array.isArray(d.sectionStrategy) ? d.sectionStrategy.slice(0, 8) : []).map((s) => ({ section: str(s.section, 8), advice: str(s.advice, 500) })),
    ifShortOnTime: str(d.ifShortOnTime, 900),
    finalWeek: list(d.finalWeek, 8),
    examDay: list(d.examDay, 8),
  };
}
