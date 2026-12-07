import { Btn } from '../../components/ui';

export function NotFound({ what = 'page' }: { what?: string }) {
  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center">
      <p className="display text-[48px] font-semibold text-gold2">Lost to history</p>
      <p className="mt-2 text-mist">This {what} is not in the ChronoVerse archive. It may not have been added yet, or the link may be wrong.</p>
      <div className="mt-6 flex justify-center gap-2"><Btn variant="gold" href="#/">Home</Btn><Btn href="#/search">Search the archive</Btn></div>
    </div>
  );
}
