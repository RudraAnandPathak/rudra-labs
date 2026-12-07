import { Link } from 'react-router';
import { useDocumentMeta } from '../lib/hooks';

export function NotFound({ what = 'page' }: { what?: string }) {
  useDocumentMeta('Not found');
  return (
    <div className="wrap py-24">
      <p className="numeral text-[6rem] leading-none text-muted">404</p>
      <h1 className="mt-6 font-serif text-[2.25rem]">There is no such {what}</h1>
      <p className="mt-3 max-w-lg text-text-soft">
        {what === 'problem'
          ? 'It may not be published yet, or the number may be mistyped. Problem numbers are never reused.'
          : 'The address may be mistyped, or the page may have moved.'}
      </p>
      <div className="mt-8 flex gap-3">
        <Link to="/problems" className="btn btn-primary">
          Browse the archive
        </Link>
        <Link to="/" className="btn btn-secondary">
          Go to the homepage
        </Link>
      </div>
    </div>
  );
}
