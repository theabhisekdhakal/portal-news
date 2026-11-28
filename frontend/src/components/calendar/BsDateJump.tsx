'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { pickBilingual, type Lang } from '@/lib/format';
import { editionHref, type Edition } from '@/lib/edition';

/** Jumps to the BS calendar day-lookup route — features/calendar.getCalendarDay
 * already exists; this is the "add a route" half of CLAUDE.md §6 item 9. */
export function BsDateJump({ lang, edition }: { lang: Lang; edition: Edition }) {
  const router = useRouter();
  const [value, setValue] = useState('');

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (value.trim()) router.push(editionHref(edition, `/calendar/${value.trim()}`));
      }}
      className="flex flex-wrap gap-2"
    >
      <input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={pickBilingual('BS date, e.g. 2082-05-18', 'बि.स. मिति, जस्तै २०८२-०५-१८', lang)}
        className="min-w-0 flex-1 rounded-md border border-neutral-300 p-2 text-sm"
      />
      <button type="submit" className="shrink-0 rounded-md bg-brand px-3 py-2 text-sm font-medium whitespace-nowrap text-white">
        {pickBilingual('Look up', 'खोज्नुहोस्', lang)}
      </button>
    </form>
  );
}
