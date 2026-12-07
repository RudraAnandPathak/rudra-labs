import { Reveal } from './Reveal';

export function Intro() {
  return (
    <section className="mx-auto max-w-[1600px] px-5 py-32 md:px-10 md:py-48">
      <div className="grid gap-12 md:grid-cols-12">
        <Reveal className="md:col-span-5">
          <p className="eyebrow">01 — Who we are</p>
        </Reveal>
        <div className="md:col-span-7">
          <Reveal>
            <h2 className="display text-[clamp(2.4rem,6.2vw,6.4rem)] leading-[0.92] tracking-[-0.05em]">
              An Independent Pursuit of <span className="text-violet">What&rsquo;s Possible.</span>
            </h2>
          </Reveal>
          <div className="mt-12 grid gap-8 text-silver md:grid-cols-2">
            <Reveal delay={0.1}>
              <p>
                Rudra Labs is an independent technology initiative. It is a place to build things properly: products
                that reason over real data, tools for public problems, and experiments at the edge of what the web can do.
              </p>
            </Reveal>
            <Reveal delay={0.2}>
              <p>
                Every project here was designed, written and shipped end to end, each as its own site with its own
                identity. Nothing on this page is padding: if something has no screenshot or no public link yet, we say so.
              </p>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
