import type { Metadata } from 'next';
import { ContactForm } from '@/components/ContactForm';

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Get in touch with Rudra Labs.',
  alternates: { canonical: '/contact/' },
};

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-[1600px] px-5 pb-32 pt-36 md:px-10">
      <p className="eyebrow mb-4">Contact</p>
      <h1 className="display text-[clamp(3rem,9vw,9.5rem)] leading-[0.88] tracking-[-0.055em]">Have Something<br />Interesting in Mind<span className="text-violet">?</span></h1>
      <div className="mt-20 grid gap-16 md:grid-cols-12">
        <p className="max-w-sm text-silver md:col-span-4">Ideas, questions or collaboration: write below. Messages go to a private inbox and are read by a person.</p>
        <div className="md:col-span-7 md:col-start-6"><ContactForm /></div>
      </div>
    </div>
  );
}
