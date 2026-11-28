/** Banner heights shared by a placed ad (AdLink) and the empty-slot
 * placeholder (AdSlot), so a slot occupies the same space either way. */
export const AD_HEIGHT_CLASS = {
  default: 'h-20 sm:h-28 lg:h-32',
  compact: 'h-32 sm:h-44 lg:h-52',
  // Homepage main-section ads — every one uses this so they all render at the same height.
  main: 'h-32 sm:h-40 lg:h-48',
};

export type AdSize = keyof typeof AD_HEIGHT_CLASS;
