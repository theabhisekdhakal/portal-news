import type { ReactNode } from 'react';

/** The red banner that opens the site's info pages (About, Privacy, Terms).
 * Runs edge to edge; on large screens it also closes the main area's top
 * padding to meet the header. */
export function PageHero({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <section className="full-bleed bg-linear-to-br from-brand to-brand-dark px-4 py-10 text-center sm:px-6 sm:py-16 lg:-mt-6 lg:py-24">
      <div className="mx-auto max-w-3xl">
        <span className="text-xs font-bold tracking-widest text-accent uppercase sm:text-sm">{eyebrow}</span>
        <h1 className="mt-3 text-2xl leading-tight font-extrabold tracking-tight text-balance text-white sm:mt-4 sm:text-4xl lg:text-5xl">{title}</h1>
        {children}
      </div>
    </section>
  );
}
