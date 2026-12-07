import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[80vh] max-w-[1600px] flex-col justify-center px-5 md:px-10">
      <p className="eyebrow mb-4">404</p>
      <h1 className="display text-[clamp(4rem,14vw,14rem)] leading-[0.84] tracking-[-0.06em]">Off the map<span className="text-violet">.</span></h1>
      <p className="mt-6 max-w-md text-silver">That page does not exist. Try the archive or head home.</p>
      <div className="mt-8 flex gap-3"><Link href="/" className="btn btn-solid">Home</Link><Link href="/work/" className="btn btn-ghost">Work</Link></div>
    </div>
  );
}
