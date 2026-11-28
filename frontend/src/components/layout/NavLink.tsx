'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

/** A header/mobile-menu link that turns brand red while you're on its page —
 * Home only on the edition's homepage itself, a category on its own page
 * (and anything under it). Header.tsx is a Server Component, so reading the
 * current path has to happen in this small client piece. */
export function NavLink({
  href,
  exact = false,
  className,
  activeClassName,
  inactiveClassName = '',
  onClick,
  children,
}: {
  href: string;
  /** Match only this exact path (Home), not everything under it. */
  exact?: boolean;
  className: string;
  activeClassName: string;
  /** Classes that would clash with `activeClassName` (e.g. the default text colour). */
  inactiveClassName?: string;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const trim = (path: string) => path.replace(/\/+$/, '') || '/';
  const current = trim(pathname);
  const target = trim(href);
  const active = exact ? current === target : current === target || current.startsWith(`${target}/`);

  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`${className} ${active ? activeClassName : inactiveClassName}`}
    >
      {children}
    </Link>
  );
}
