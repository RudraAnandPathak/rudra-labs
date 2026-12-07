import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function NotFound() {
  return (
    <main id="main" className="atmosphere sci-grid min-h-screen grid place-items-center px-6">
      <div className="max-w-md text-center">
        <Logo />
        <h1 className="font-serif text-4xl text-white mt-8">This page is not in our index.</h1>
        <p className="text-muted mt-3">The address may be mistyped or the page may have moved.</p>
        <div className="flex justify-center gap-3 mt-8">
          <Link href="/" className="h-10 px-4 inline-flex items-center rounded-lg border border-line text-sm hover:border-cyan/60">Home</Link>
          <Link href="/dashboard/" className="h-10 px-4 inline-flex items-center rounded-lg bg-cyan text-navy text-sm font-medium">Open the dashboard</Link>
        </div>
      </div>
    </main>
  );
}
