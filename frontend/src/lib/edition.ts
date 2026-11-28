/**
 * The two independently-run editions this app serves under `/en` and `/np` —
 * mirrors `common.models.Edition` on the backend. `en` is the primary/default
 * edition (the root `/` redirects to it — see `app/page.tsx`). Every internal
 * same-origin link must be prefixed with the current edition (see
 * `editionHref`); the only unprefixed routes are `/admin/*` and
 * `/dashboard/superadmin/*`, which manage both editions at once.
 */
import type { Lang } from './format';

export type Edition = 'en' | 'np';

export const EDITIONS: Edition[] = ['en', 'np'];

export function isEdition(value: string): value is Edition {
  return value === 'en' || value === 'np';
}

/** The same two editions as Django spells them (`common.models.Edition`): the
 * Nepali edition is `ne` on the API but `np` in this app's URLs, cookies and
 * `Lang`. Every `edition` sent to or read back from the API crosses through
 * `toApiEdition`/`fromApiEdition` — nothing else should compare against `'ne'`. */
export type ApiEdition = 'en' | 'ne';

export function toApiEdition(edition: Edition): ApiEdition {
  return edition === 'np' ? 'ne' : 'en';
}

export function fromApiEdition(edition: ApiEdition): Edition {
  return edition === 'ne' ? 'np' : 'en';
}

/** A session belongs to one edition, or to the edition-less superadmin
 * (`/admin/login`, `/dashboard/superadmin`) — see CLAUDE.md pasted-content
 * Phase 3: separate `np_access_<scope>`/`np_refresh_<scope>` cookie pairs so
 * logging into one never authenticates the others. */
export type SessionScope = Edition | 'admin';

/** The other edition — what the EN/नेपाली toggle links to. */
export function otherEdition(edition: Edition): Edition {
  return edition === 'en' ? 'np' : 'en';
}

/** `np` is 100% Nepali UI/content, `en` is 100% English — there is no longer a
 * separate reader-chosen language preference (see CLAUDE.md pasted-content
 * Phase 4). `Edition` and `Lang` share the same two values on purpose, so
 * this (and `editionFromLang`) is just an identity pass-through — kept as a
 * named helper so call sites read as "the language for this edition" rather
 * than silently relying on the two types lining up. */
export function langForEdition(edition: Edition): Lang {
  return edition;
}

export function editionFromLang(lang: Lang): Edition {
  return lang;
}

/** Prefixes a root-relative path with the given edition, e.g. `editionHref('np', '/calendar')` -> `/np/calendar`. */
export function editionHref(edition: Edition, path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `/${edition}${clean}`;
}
