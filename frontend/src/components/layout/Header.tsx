import Image from 'next/image';
import Link from 'next/link';
import { getMe } from '@/features/accounts/api';
import { logoutAction } from '@/features/accounts/actions';
import { getCalendarDay } from '@/features/calendar/api';
import { userPhoto } from '@/features/accounts/types';
import { getBranding } from '@/features/feedback/branding';
import { getCategories } from '@/features/news/api';
import { bsDateKey, formatBsDate, getTodayBs, pickBilingual, siteName } from '@/lib/format';
import { editionHref, type Edition } from '@/lib/edition';
import { safely } from '@/lib/safe';
import { getSession } from '@/lib/session';
import { AccountMenu } from './AccountMenu';
import { Clock } from './Clock';
import { HeaderLocation } from './HeaderLocation';
import { LanguageToggle } from './LanguageToggle';
import { MobileNav } from './MobileNav';
import { NavLink } from './NavLink';
import { orderBySections } from './sections';


export async function Header({ edition }: { edition: Edition }) {
  const session = await getSession(edition);
  // Superadmin authenticates under a separate 'admin'-scoped cookie
  // (CLAUDE.md pasted-content Phase 3), never this edition's session — check
  // it too so a superadmin browsing the public site still sees a working
  // Dashboard link straight to /dashboard/superadmin. Only /admin/login ever
  // sets this cookie, so its mere presence is enough here — the superadmin
  // layout re-verifies the role from the token before granting entry anyway.
  const adminSession = await getSession('admin');
  const href = (path: string) => editionHref(edition, path);
  const branding = await getBranding();
  const name = siteName(session.lang);
  const todayBs = getTodayBs();
  const todayBsKey = bsDateKey(todayBs);

  const [categories, me, adminMe, calendarDay] = await Promise.all([
    safely(getCategories(edition), []),
    session.accessToken ? safely(getMe(session.accessToken), null) : Promise.resolve(null),
    adminSession.accessToken ? safely(getMe(adminSession.accessToken), null) : Promise.resolve(null),
    safely(getCalendarDay(todayBsKey), null),
  ]);

  const isSuperadmin = Boolean(adminSession.accessToken);
  // A superadmin can also hold this edition's session (Django accepts their
  // credentials on /en/login and /np/login) — they still get the Dashboard entry.
  const isEditionSuperadmin = !isSuperadmin && me?.role.name === 'superadmin';
  const isReporter = me?.role.name === 'reporter';
  // Superadmin authenticates separately from the edition session (see the
  // comment above), so its own profile — for the account menu's name/avatar
  // — comes from `adminMe`, not `me`.
  const activeUser = isSuperadmin ? adminMe : me;
  // Everyone gets "My account"/"Settings"/"Log out" in the menu; only
  // reporters and superadmins additionally get a Dashboard entry — there is
  // no dashboard for a plain reader to go to.
  const isAnySuperadmin = isSuperadmin || isEditionSuperadmin;
  const dashboardHref = isAnySuperadmin ? '/dashboard/superadmin' : href('/dashboard/reporter');
  const dashboardLabel = pickBilingual(
    isAnySuperadmin ? 'Dashboard' : 'Reporter dashboard',
    isAnySuperadmin ? 'ड्यासबोर्ड' : 'रिपोर्टर ड्यासबोर्ड',
    session.lang,
  );
  const showDashboard = isAnySuperadmin || isReporter;

  const locale = session.lang === 'np' ? 'ne-NP' : 'en-US';
  // English mode shows the AD date, Nepali mode shows the BS date (with its tithi) —
  // one date per language, not both. The AD date stacks the weekday over a short date.
  const todayAdWeekday = new Date().toLocaleDateString(locale, { weekday: 'long' });
  const todayAdShort = new Date().toLocaleDateString(locale, { day: 'numeric', month: 'short' });
  // The phone header row has no room for "Thursday" — "Thu" there, the full name from `sm` up.
  const todayAdWeekdayShort = new Date().toLocaleDateString(locale, { weekday: 'short' });
  const todayBsLabel = formatBsDate(todayBs, session.lang);
  // Only the main sections — plain links, which is what Google builds a
  // result's sitelinks from. Every other category stays reachable from its
  // homepage section and the footer.
  const visibleCategories = orderBySections(categories).filter((category) => category.show_in_menu);

  return (
    <header className="sticky top-0 z-40 bg-white dark:bg-neutral-950">
      <div className="h-1.5 bg-linear-to-r from-brand to-accent" />
      <div className="border-b border-neutral-200 bg-white text-neutral-700 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300">
        {/* Mobile/tablet top row: [hamburger + logo + date/time stacked] on left | [language + login] on right */}
        {/* Desktop: full flex row as before */}
        <div className="mx-auto flex max-w-[1800px] items-center justify-between gap-x-3 px-4 py-2.5 text-base leading-none font-semibold sm:px-6 lg:px-10 lg:py-3 xl:px-14 2xl:text-lg">
          {/* min-w-0 lets this side shrink instead of pushing the header past the screen edge. */}
          <div className="-ml-4 flex min-w-0 items-center gap-2 lg:ml-0 lg:gap-3">
            <MobileNav categories={visibleCategories} edition={edition} lang={session.lang} />
            {/* Logo + date/time stacked below on mobile/tablet */}
            <div className="flex min-w-0 flex-col lg:flex-row lg:items-center lg:gap-3">
              <Link
                href={href('/')}
                className="flex items-center shrink-0 transition-opacity hover:opacity-90"
                aria-label={name}
              >
                <Image
                  src={branding.logo ?? "/logo-national-press.png"}
                  alt={name}
                  width={593}
                  height={140}
                  priority
                  className="h-7 w-auto object-contain sm:h-8 md:h-9 2xl:h-11 dark:hidden"
                />
                <Image
                  src={branding.logoDark ?? "/logo-national-press-dark.png"}
                  alt={name}
                  width={593}
                  height={140}
                  priority
                  className="hidden h-7 w-auto object-contain sm:h-8 md:h-9 2xl:h-11 dark:block"
                />
                <span className="sr-only">{name}</span>
              </Link>
              {/* Date + time + weather — always shown directly below the logo on mobile/tablet,
                  hidden on desktop (shown in the left group). */}
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-semibold text-neutral-500 leading-none lg:hidden dark:text-neutral-400">
                <Link href={href('/calendar')} className="whitespace-nowrap hover:text-brand">
                  {session.lang === 'np' ? (
                    todayBsLabel
                  ) : (
                    <>
                      <span className="sm:hidden">{`${todayAdWeekdayShort}, ${todayAdShort}`}</span>
                      <span className="hidden sm:inline">{`${todayAdWeekday}, ${todayAdShort}`}</span>
                    </>
                  )}
                </Link>
                <Clock
                  lang={session.lang}
                  timeFormat={session.timeFormat}
                  compact
                  className="flex items-center gap-1 whitespace-nowrap border-l border-neutral-200 pl-2 dark:border-neutral-700"
                />
              </div>
            </div>
            {/* Desktop-only: date link beside logo */}
            <Link
              href={href('/calendar')}
              className="hidden items-baseline gap-2 border-l text-sm 2xl:text-base border-neutral-200 pl-3 hover:text-brand lg:flex dark:border-neutral-800"
            >
              {session.lang === 'np' ? (
                <>
                  <span className="date-link">{todayBsLabel}</span>
                  {calendarDay?.tithi && <span className="hidden font-medium text-neutral-500 2xl:inline dark:text-neutral-400">({calendarDay.tithi})</span>}
                </>
              ) : (
                <span className="date-link flex flex-col items-center self-center leading-none gap-px">
                  <span>{todayAdWeekday}</span>
                  <span>{todayAdShort}</span>
                </span>
              )}
            </Link>
            <Clock lang={session.lang} timeFormat={session.timeFormat} className="hidden items-center gap-1.5 border-l text-sm 2xl:text-base border-neutral-200 pl-3 lg:flex dark:border-neutral-800" />
          </div>
          {/* Right side: language toggle + login (always visible on mobile) */}
          <nav className="flex shrink-0 items-center gap-1.5 sm:gap-2 lg:gap-4">
            <HeaderLocation lang={session.lang} />
            <LanguageToggle edition={edition} />
            {session.isAuthenticated || isSuperadmin ? (
              <AccountMenu
                lang={session.lang}
                displayName={activeUser?.full_name ?? pickBilingual('Account', 'खाता', session.lang)}
                avatar={activeUser ? userPhoto(activeUser) : null}
                accountHref={session.isAuthenticated ? href('/me') : undefined}
                notesHref={session.isAuthenticated ? href('/me/notes') : undefined}
                settingsHref={href('/settings')}
                dashboardHref={showDashboard ? dashboardHref : undefined}
                dashboardLabel={showDashboard ? dashboardLabel : undefined}
                logoutAction={logoutAction.bind(null, isSuperadmin ? 'admin' : edition)}
              />
            ) : (
              <>
                <Link
                  href={href('/login')}
                  className="whitespace-nowrap rounded-full border border-neutral-300 px-2 py-1 text-[11px] font-semibold hover:border-neutral-950 hover:text-neutral-950 sm:px-2.5 sm:py-1.5 sm:text-xs 2xl:text-base dark:border-neutral-700 dark:hover:border-white dark:hover:text-white"
                >
                  {pickBilingual('Log in', 'लग इन', session.lang)}
                </Link>
                {/* Register and Settings buttons — hidden for now, kept for later.
                <Link
                  href={href('/register')}
                  className="rounded-full bg-brand px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-dark 2xl:text-base"
                >
                  {pickBilingual('Register', 'दर्ता गर्नुहोस्', session.lang)}
                </Link>
                <Link
                  href={href('/settings')}
                  aria-label={pickBilingual('Settings', 'सेटिङहरू', session.lang)}
                  className="flex items-center rounded-full p-2 text-neutral-700 hover:bg-neutral-100 hover:text-brand dark:text-neutral-300 dark:hover:bg-neutral-900"
                >
                  <svg aria-hidden viewBox="0 0 24 24" fill="none" className="h-7 w-7">
                    <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" stroke="currentColor" strokeWidth="1.5" />
                    <path
                      d="M19.4 13.5c.1-.5.1-1 0-1.5l1.4-1.2-1.5-2.6-1.8.5c-.4-.3-.8-.6-1.3-.8l-.3-1.9h-3l-.3 1.9c-.5.2-.9.5-1.3.8l-1.8-.5-1.5 2.6L9.4 12c-.1.5-.1 1 0 1.5l-1.4 1.2 1.5 2.6 1.8-.5c.4.3.8.6 1.3.8l.3 1.9h3l.3-1.9c.5-.2.9-.5 1.3-.8l1.8.5 1.5-2.6-1.4-1.2Z"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    />
                  </svg>
                </Link>
                */}
              </>
            )}
          </nav>
        </div>
      </div>

      <div className="h-1 bg-linear-to-r from-accent to-brand" />

      {/* Below lg the hamburger (MobileNav) already lists every category, so this bar is desktop-only. */}
      <nav aria-label={pickBilingual('Main sections', 'मुख्य विधाहरू', session.lang)} className="hidden border-b border-neutral-200 bg-white lg:block dark:border-neutral-800 dark:bg-neutral-950">
        <div className="mx-auto flex max-w-[1800px] items-center gap-4 px-4 sm:px-6 lg:pr-3 lg:pl-10 xl:pr-4 xl:pl-14">
          {/* On desktop the menu starts right under the divider line after the
              wordmark (the date link's left border): this invisible copy of the
              wordmark in its own font takes up exactly its width, and -mr-3
              leaves the top row's 12px gap-3 before that line (cancelling the
              rest of this row's gap-6). */}
          <span
            aria-hidden
            className="invisible -mr-3 hidden shrink-0 text-2xl font-extrabold tracking-tight whitespace-pre sm:text-3xl lg:block"
          >
            {name}
          </span>
          <ul className="flex min-w-0 flex-1 gap-5 overflow-x-auto text-base font-semibold xl:gap-7 2xl:text-lg whitespace-nowrap text-neutral-950 dark:text-neutral-100">
            <li>
              <NavLink
                href={href('/')}
                exact
                className="inline-block border-b-2 py-3 hover:border-brand hover:text-brand"
                activeClassName="border-brand text-brand"
                inactiveClassName="border-transparent"
              >
                {pickBilingual('Home', 'गृहपृष्ठ', session.lang)}
              </NavLink>
            </li>
            {visibleCategories.map((category) => (
              <li key={category.id} className="shrink-0">
                <NavLink
                  href={href(`/category/${category.slug}`)}
                  className="inline-block border-b-2 py-3 hover:border-brand hover:text-brand"
                  activeClassName="border-brand text-brand"
                  inactiveClassName="border-transparent"
                >
                  {pickBilingual(category.name, category.name_np, session.lang)}
                </NavLink>
              </li>
            ))}
          </ul>

          <form action={href('/')} method="GET" role="search" className="ml-auto hidden w-full max-w-36 shrink-0 py-1.5 lg:block">
            <label htmlFor="site-search" className="sr-only">
              Search news
            </label>
            <div className="flex items-center rounded-full border border-neutral-300 bg-neutral-50 px-2.5 py-1 focus-within:border-brand dark:border-neutral-700 dark:bg-neutral-900">
              <svg
                aria-hidden
                viewBox="0 0 20 20"
                fill="none"
                className="mr-1.5 h-3 w-3 shrink-0 text-neutral-400"
              >
                <circle cx="9" cy="9" r="6.5" stroke="currentColor" strokeWidth="1.5" />
                <path d="m18 18-4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <input
                id="site-search"
                type="search"
                name="search"
                placeholder="Search…"
                className="w-full bg-transparent text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none dark:text-neutral-100"
              />
            </div>
          </form>
        </div>
      </nav>
    </header>
  );
}
