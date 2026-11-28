'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

/** A link that always lands at the very top of the page, sticky header
 * included: Next.js on its own stops at the page content below the header, and
 * doesn't move at all for a link to the page you're already on. So `scroll` is
 * off and this does the scrolling — animated within the same page, instant
 * when leaving it. Footer.tsx is a Server Component, so the click handler has
 * to live in this small client piece. */
export function BackToTopLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const trim = (path: string) => path.replace(/\/+$/, '') || '/';
  const samePage = trim(pathname) === trim(href);

  return (
    <Link
      href={href}
      scroll={false}
      onClick={() => window.scrollTo({ top: 0, behavior: samePage ? 'smooth' : 'instant' })}
      className={className}
    >
      {children}
    </Link>
  );
}
