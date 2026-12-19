export interface NavItem { path: string; label: string; short: string; blurb: string }
export const NAV: NavItem[] = [
  { path: "/", label: "Overview", short: "Overview", blurb: "Global indicators at a glance" },
  { path: "/explorer", label: "Earth Explorer", short: "Explorer", blurb: "Satellite layers on an interactive map" },
  { path: "/atmosphere", label: "Atmosphere", short: "Atmosphere", blurb: "Greenhouse gases and air quality" },
  { path: "/forests", label: "Forest Intelligence", short: "Forests", blurb: "Forest area, tree cover loss, vegetation" },
  { path: "/oceans", label: "Ocean Intelligence", short: "Oceans", blurb: "Sea temperature, sea level, acidification" },
  { path: "/wildfires", label: "Wildfire Observatory", short: "Wildfires", blurb: "Fire detections and burnt area" },
  { path: "/climate", label: "Climate Observatory", short: "Climate", blurb: "Temperature, precipitation, projections" },
  { path: "/water", label: "Water Intelligence", short: "Water", blurb: "Freshwater, drought and floods" },
  { path: "/risk", label: "Environmental Risk", short: "Risk", blurb: "Explainable pressure index" },
  { path: "/space", label: "Space Observatory", short: "Space", blurb: "Asteroids, space weather and Earth-watching satellites" },
  { path: "/history", label: "Historical Analysis", short: "History", blurb: "Trends, anomalies and change points" },
  { path: "/assistant", label: "AI Research Assistant", short: "Assistant", blurb: "Ask questions, get cited answers" },
  { path: "/learn", label: "Student Hub", short: "Students", blurb: "Simple explanations, glossary and quizzes" },
  { path: "/data", label: "Data Observatory", short: "Data", blurb: "Every dataset, status and validation" },
  { path: "/methodology", label: "Methodology", short: "Method", blurb: "How TerraPulse processes data" },
];
