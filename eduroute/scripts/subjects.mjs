// Subject areas are DERIVED by EduRoute from official programme names (keyword rules).
// They are not published by the universities. The UI labels them accordingly.
export const SUBJECT_AREAS = [
  "Engineering & Technology","Computer Science & Data","Natural Sciences","Mathematics & Statistics",
  "Life Sciences & Health","Social Sciences","Business & Economics","Humanities & Languages",
  "Arts, Architecture & Design","Law, Policy & Government","Education","Earth & Environment",
];
const RULES = [
  ["Computer Science & Data", /computer|data science|artificial intelligence|robotics|informatics/i],
  ["Arts, Architecture & Design", /architect|design|urbanism|landscape|art,|visual|music|theater|film|fine art/i],
  ["Life Sciences & Health", /biolog|bio\b|biomedical|neuroscience|medic|life science|vet|nanobiology|psycholog|health|anthropolog.*biolog|biotech/i],
  ["Earth & Environment", /earth|climate|environment|geograph|geomatics|geophysic|sustainab|energy|ecology|geolog/i],
  ["Mathematics & Statistics", /math|statistic|quantum information/i],
  ["Natural Sciences", /physics|chemistry|chemical and physical|astro|natural sciences|materials science|molecular/i],
  ["Business & Economics", /econom|business|management|finance|marketing/i],
  ["Law, Policy & Government", /\blaw\b|policy|government|politic/i],
  ["Education", /education|teacher/i],
  ["Engineering & Technology", /engineer|technolog|aerospace|marine|offshore|control|transport|industrial|construction|mechanical|electrical|\bcivil engineering/i],
  ["Humanities & Languages", /history|philosoph|classics|english|linguistic|language|literature|religion|theology|studies|anglo|archaeolog|asian|african|folklore|comparative|romance|germanic|slavic|near eastern|south asian|east asian|oriental/i],
  ["Social Sciences", /social|sociolog|anthropolog|human, social|geograph|psychological/i],
];
const OVERRIDES = {
  "Complex Systems Engineering and Management": "Engineering & Technology",
  "Construction Management and Engineering": "Engineering & Technology",
  "Engineering and Policy Analysis": "Engineering & Technology",
  "Social Studies": "Social Sciences",
  "Near Eastern Languages and Civilizations": "Humanities & Languages",
  "Environment, Law, and Economics": "Earth & Environment",
};
export function subjectArea(name) {
  if (OVERRIDES[name]) return OVERRIDES[name];
  for (const [area, re] of RULES) if (re.test(name)) return area;
  return null;
}
