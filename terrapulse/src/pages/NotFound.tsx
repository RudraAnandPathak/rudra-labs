import { Link } from "react-router-dom";
import { NAV } from "../nav";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-24 text-center">
      <p className="eyebrow">404 · Off the map</p>
      <h1 className="mt-3 font-display text-5xl text-ink">This location has no data</h1>
      <p className="mt-4 text-ink-2">The page you requested does not exist. Try one of the TerraPulse modules:</p>
      <div className="mt-8 flex flex-wrap justify-center gap-2">{NAV.map(n => <Link key={n.path} className="chip" to={n.path}>{n.label}</Link>)}</div>
    </div>
  );
}
