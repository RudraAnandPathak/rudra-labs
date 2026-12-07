import { basket, useBasket } from "../lib/basket";
export function BasketButton({ id }: { id: number }) {
  const b = useBasket(); const on = b.includes(id);
  return <button className="btn" aria-pressed={on} onClick={() => (on ? basket.remove(id) : basket.add(id))} title={`Collected papers are used by Compare and Reports (max ${basket.max}).`}>{on ? "✓ In collection" : "+ Add to collection"}</button>;
}
