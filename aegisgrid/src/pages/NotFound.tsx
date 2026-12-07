import { Link } from "react-router-dom";
import { NAV } from "../components/Layout";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-3xl py-20 text-center">
      <p className="kicker">404 · No route</p>
      <h1 className="wide mt-3 text-4xl font-semibold">This grid square is empty</h1>
      <p className="mt-4 text-steel">The page you requested does not exist. Try one of the AegisGrid modules:</p>
      <div className="mt-8 flex flex-wrap justify-center gap-2">{NAV.flatMap(g => g.items).map(n => <Link key={n.to} className="chip" to={n.to}>{n.label}</Link>)}</div>
    </div>
  );
}
