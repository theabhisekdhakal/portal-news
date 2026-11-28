'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath, updateTag } from 'next/cache';
import { ApiError, apiErrorMessage, apiFieldErrors } from '@/lib/api-client';
import { FOLLOWED_LIMIT, followedCookie } from '@/lib/config';
import { editionHref, langForEdition, toApiEdition, type Edition, type SessionScope } from '@/lib/edition';
import { localizeApiMessage, pickBilingual, type Lang } from '@/lib/format';
import { getSession, getStaffSession } from '@/lib/session';
import { flashToast } from '@/lib/toast';
import {
  CATEGORIES_TAG,
  createCategory,
  createNews,
  deleteCategory,
  deleteNews,
  moderateComment,
  postComment,
  reviewArticle,
  updateCategory,
  updateNews,
} from './api';
import type { CategoryWritePayload, NewsDetail, NewsStatus, NewsWritePayload, ReviewDecision, ScopeLevel } from './types';

/** Language for an action's toasts and errors: the edition's, for a reporter
 * working in /en or /np; English for the superadmin, whose dashboard is
 * English for both editions' articles (`scope` from getStaffSession/getSession). */
function actionLang(scope: SessionScope | undefined, edition: Edition): Lang {
  return scope === 'admin' ? 'en' : langForEdition(edition);
}

/** Where the editor goes after a save: the superadmin's cross-edition news
 * table, or the reporter's own My Articles. */
function staffHome(scope: SessionScope | undefined, edition: Edition): string {
  return scope === 'admin' ? '/dashboard/superadmin/news' : editionHref(edition, '/dashboard/reporter');
}

/** Toast for an article write, worded from the status Django actually saved —
 * not the one the form asked for — so a submission that was routed to review
 * instead of going live is never announced as "published". */
function flashArticleToast(article: NewsDetail, lang: Lang, wasPublished = false, emergency = false) {
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  if (article.details_status === 'pending_review') {
    return flashToast(
      t(
        'Details submitted for review — the headline stays live until they are approved.',
        'विवरण समीक्षाका लागि पठाइयो — स्वीकृत नहुन्जेल शीर्षक प्रकाशित नै रहन्छ।',
      ),
      'info',
    );
  }
  if (emergency && article.status === 'published') {
    const category = pickBilingual(article.category.name, article.category.name_np, lang);
    return flashToast(
      t(`🚨 Emergency news published — it is live in ${category} now.`, `🚨 आपतकालीन समाचार प्रकाशित भयो — अब यो ${category} मा छ।`),
    );
  }
  switch (article.status) {
    case 'published':
      return flashToast(
        wasPublished
          ? t('Changes saved — the article is live.', 'परिवर्तन सुरक्षित भयो — समाचार प्रकाशित छ।')
          : t('Article published — it is now live.', 'समाचार प्रकाशित भयो।'),
      );
    case 'pending_review':
      return flashToast(t('Article submitted for review.', 'समाचार समीक्षाका लागि पठाइयो।'), 'info');
    case 'draft':
      return flashToast(t('Draft saved.', 'मस्यौदा सुरक्षित भयो।'), 'info');
    default:
      return flashToast(t('Changes saved.', 'परिवर्तन सुरक्षित भयो।'), 'info');
  }
}

/** Django's per-field messages (e.g. `category`), for the dropdowns that
 * show them under themselves — DRF's stock wording translated on /np. */
function fieldErrorsFrom(error: unknown, lang: Lang): Record<string, string> {
  return Object.fromEntries(
    Object.entries(apiFieldErrors(error)).map(([field, message]) => [field, localizeApiMessage(message, lang)]),
  );
}

/** A form error, shown under the form as usual — and, for an emergency
 * publish, also as an error toast, since the reporter is waiting on it to go
 * live and mustn't miss that it didn't. Hands the submitted values back so the
 * form can refill itself (see `NewsFormState.values`). */
async function failure(
  message: string,
  formData: FormData,
  lang: Lang,
  fieldErrors?: Record<string, string>,
): Promise<NewsFormState> {
  const emergency = formData.get('emergency') === '1';
  if (emergency) {
    await flashToast(pickBilingual(`Emergency news NOT published — ${message}`, `आपतकालीन समाचार प्रकाशित भएन — ${message}`, lang), 'error');
  }
  return formFailure(message, formData, fieldErrors);
}

/** Every failed create/update returns this instead of a bare `{ error }`. */
function formFailure(message: string, formData: FormData, fieldErrors?: Record<string, string>): NewsFormState {
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === 'string' ? value : undefined;
  };
  const cover = formData.get('cover_image');
  return {
    error: message,
    values: {
      title: text('title'),
      title_np: text('title_np'),
      subheading: text('subheading'),
      subheading_np: text('subheading_np'),
      body: text('body'),
      body_np: text('body_np'),
      category: text('category'),
      status: text('status'),
      scope_level: text('scope_level'),
      ward: text('ward'),
      // Only meaningful where the form has the box (see payloadFromFormData).
      is_banner: formData.has('banner_field') ? formData.get('banner') === '1' : undefined,
      is_emergency: formData.get('emergency') === '1',
    },
    coverImageDropped: cover instanceof File && cover.size > 0,
    imagesDropped: formData.getAll('images').some((file) => file instanceof File && file.size > 0),
    fieldErrors,
  };
}

/** Every reader-facing page renders from the cached news feed
 * (features/news/api.ts), so any article write refreshes everything under
 * the edition layout — home, category, article and dashboard pages alike.
 * `revalidatePath` matches the route *file* structure, so this has to be the
 * `/[edition]` pattern (a literal `/en` would match nothing) and therefore
 * covers both editions. */
function revalidateNews() {
  revalidatePath('/[edition]', 'layout');
}

const FOLLOW_MAX_AGE = 60 * 60 * 24 * 30;

/** Follow/unfollow a breaking story in this browser — no account needed. The
 * slugs live in a per-edition cookie (newest first, capped at FOLLOWED_LIMIT);
 * the home page's FollowedStories strip then shows each one with a direct
 * "Read full story" link once its details are published. A cookie set inside
 * a Server Action already re-renders the current page. */
async function setFollowed(edition: Edition, update: (slugs: string[]) => string[]) {
  const store = await cookies();
  const name = followedCookie(edition);
  const current = (store.get(name)?.value ?? '').split(',').filter(Boolean);
  const next = update(current).slice(0, FOLLOWED_LIMIT);
  if (next.length === 0) store.delete(name);
  else store.set(name, next.join(','), { sameSite: 'lax', path: '/', maxAge: FOLLOW_MAX_AGE });
}

export async function followStory(edition: Edition, slug: string): Promise<void> {
  await setFollowed(edition, (slugs) => [slug, ...slugs.filter((s) => s !== slug)]);
}

export async function unfollowStory(edition: Edition, slug: string): Promise<void> {
  await setFollowed(edition, (slugs) => slugs.filter((s) => s !== slug));
}

export interface CommentFormState {
  error: string | null;
  /** True once a comment was accepted — it is held for moderation, so the
   * form says so instead of the comment simply not appearing. */
  submitted: boolean;
}

export async function addComment(edition: Edition, slug: string, _prev: CommentFormState, formData: FormData): Promise<CommentFormState> {
  const session = await getSession(edition);
  if (!session.accessToken) {
    return { error: 'You must be logged in to comment.', submitted: false };
  }

  const body = String(formData.get('body') ?? '').trim();
  if (!body) {
    return { error: 'Comment cannot be empty.', submitted: false };
  }

  try {
    await postComment(slug, edition, body, session.accessToken);
  } catch (error) {
    if (error instanceof ApiError) {
      return { error: apiErrorMessage(error, 'Could not post your comment. Please try again.'), submitted: false };
    }
    throw error;
  }

  revalidatePath('/[edition]/news/[slug]', 'page');
  return { error: null, submitted: true };
}

/** What the reporter had typed, exactly as submitted (untrimmed). */
export interface NewsFormValues {
  title?: string;
  title_np?: string;
  subheading?: string;
  subheading_np?: string;
  body?: string;
  body_np?: string;
  category?: string;
  status?: string;
  scope_level?: string;
  ward?: string;
  is_banner?: boolean;
  is_emergency?: boolean;
}

export interface NewsFormState {
  error: string | null;
  /** Set whenever a create/update fails. React 19 resets a `<form action>`'s
   * uncontrolled fields to their `defaultValue` after every submission, so
   * NewsForm/BreakingNewsForm use these as the defaults — otherwise a rejected
   * save would wipe the reporter's title and body. */
  values?: NewsFormValues;
  /** A cover image was picked but the save failed. A browser can't refill a
   * file input, so the form asks for it again. */
  coverImageDropped?: boolean;
  /** Same for new photos picked in the Photos section. */
  imagesDropped?: boolean;
  /** Messages for single fields, keyed by form field name (`category`,
   * `status`, `scope_level`, `ward`) — shown under that field. */
  fieldErrors?: Record<string, string>;
}

/** Django's ImageField caps the stored path (`news/covers/<name>`) at 100
 * characters, and may append a 7-char suffix on a name clash — so long
 * camera/download filenames get cut to a 50-char base before upload. */
function shortenFileName(file: File): File {
  const MAX_BASE = 50;
  const dot = file.name.lastIndexOf('.');
  const ext = dot > 0 ? file.name.slice(dot).toLowerCase().slice(0, 6) : '';
  const base = (dot > 0 ? file.name.slice(0, dot) : file.name)
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_BASE) || 'cover';
  const name = base + ext;
  return name === file.name ? file : new File([file], name, { type: file.type });
}

function payloadFromFormData(formData: FormData): Omit<NewsWritePayload, 'edition'> {
  // The <input type="file"> always submits a File entry, even when nothing
  // was picked (an empty, zero-byte File) — only treat it as a real upload
  // when it actually has bytes. Omitting the key entirely (rather than
  // sending null) on an edit leaves the reporter's existing cover image
  // untouched, since there's no "remove image" control in this form.
  const coverImageFile = formData.get('cover_image');
  const cover_image = coverImageFile instanceof File && coverImageFile.size > 0 ? shortenFileName(coverImageFile) : undefined;

  const title = String(formData.get('title') ?? '').trim();
  const title_np = String(formData.get('title_np') ?? '').trim();
  const subheading = String(formData.get('subheading') ?? '').trim();
  const subheading_np = String(formData.get('subheading_np') ?? '').trim();
  const body = String(formData.get('body') ?? '').trim();
  const body_np = String(formData.get('body_np') ?? '').trim();
  // NewsForm's "Emergency publish" button: goes live at once in its own
  // category, skipping review — not breaking news, so never on the breaking bar.
  const emergency = formData.get('emergency') === '1';
  // NewsForm's "Banner news" checkbox — sent either way, so unticking it on an
  // edit takes the story back off the banner. A breaking story's form has no
  // such box, so it is left out there.
  const banner = formData.has('banner_field') ? formData.get('banner') === '1' : undefined;
  // NewsForm's Photos section (NewsImagesField). `images_field` marks that the
  // form has it, so keeping none still deletes them all rather than meaning
  // "leave them alone" — the breaking form has no such section.
  const images = formData
    .getAll('images')
    .filter((file): file is File => file instanceof File && file.size > 0)
    .map(shortenFileName);
  const hasImagesField = formData.has('images_field');
  const strings = (key: string) => formData.getAll(key).map((value) => String(value).trim());

  return {
    // The Nepali edition's editor only asks for the Nepali fields (see
    // NewsForm), but Django's `title`/`body` are the required, always-shown
    // pair on every article — so they carry the Nepali text there too.
    title: title || title_np,
    title_np,
    subheading: subheading || subheading_np,
    subheading_np,
    body: body || body_np,
    body_np,
    cover_image,
    category: Number(formData.get('category')),
    scope_level: (String(formData.get('scope_level') ?? '') || 'national') as ScopeLevel,
    ward: formData.get('ward') ? Number(formData.get('ward')) : null,
    status: emergency ? 'published' : (String(formData.get('status') ?? 'draft') as NewsStatus),
    ...(emergency && { is_emergency: true }),
    ...(banner !== undefined && { is_banner: banner }),
    ...(images.length > 0 && { images, image_captions: strings('image_captions') }),
    ...(hasImagesField && {
      keep_images: strings('keep_images').join(','),
      keep_image_captions: strings('keep_image_captions'),
    }),
  };
}

/** Create — reporter/superadmin only; Django's `IsReporterOrReadOnly` is the
 * real boundary (CLAUDE.md §3 item 5), this is just a friendlier error.
 * `edition` is bound from the `/[edition]/dashboard/reporter/new` route the
 * reporter is posting from — it picks the session cookie to read (each
 * edition has its own, CLAUDE.md pasted-content Phase 3). Django stamps the
 * article with the reporter's own edition; the `edition` sent here only
 * decides it for a superadmin, who belongs to neither. */
export async function createNewsAction(edition: Edition, _prev: NewsFormState, formData: FormData): Promise<NewsFormState> {
  const session = await getStaffSession(edition);
  const lang = actionLang(session.scope, edition);
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  if (!session.accessToken) return formFailure(t('You must be logged in.', 'तपाईं लग इन हुनुपर्छ।'), formData);

  const payload: NewsWritePayload = { ...payloadFromFormData(formData), edition: toApiEdition(edition) };
  const emergency = formData.get('emergency') === '1';
  if (!payload.title || !payload.subheading || !payload.body || !payload.category) {
    return failure(
      t('Title, subheading, body and category are required.', 'शीर्षक, उपशीर्षक, मुख्य भाग र विधा अनिवार्य छन्।'),
      formData,
      lang,
      payload.category ? undefined : { category: t('Choose a category.', 'विधा छान्नुहोस्।') },
    );
  }
  try {
    const article = await createNews(payload, session.accessToken);
    await flashArticleToast(article, lang, false, emergency);
  } catch (error) {
    if (error instanceof ApiError) {
      return failure(
        apiErrorMessage(error, t('Could not create the article — check your details.', 'समाचार बनाउन सकिएन — विवरण जाँच गर्नुहोस्।')),
        formData,
        lang,
        fieldErrorsFrom(error, lang),
      );
    }
    throw error;
  }

  revalidateNews();
  if (session.scope === 'admin') revalidatePath('/dashboard/superadmin', 'layout');
  // Back to the article list, where the new one now heads it.
  redirect(staffHome(session.scope, edition));
}

/** Publishes a breaking headline straight to the breaking bar — any reporter
 * level or a superadmin, with no review step (it can't wait). Only the
 * headline, category and location; the details are added later through the
 * normal editor (`updateNewsAction`), and Django keeps it out of the category
 * feeds until they are. */
export async function createBreakingNewsAction(edition: Edition, _prev: NewsFormState, formData: FormData): Promise<NewsFormState> {
  const session = await getStaffSession(edition);
  const lang = actionLang(session.scope, edition);
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  if (!session.accessToken) return formFailure(t('You must be logged in.', 'तपाईं लग इन हुनुपर्छ।'), formData);

  const title = String(formData.get('title') ?? '').trim();
  const title_np = String(formData.get('title_np') ?? '').trim();
  const payload: NewsWritePayload = {
    // Same rule as payloadFromFormData: `title` carries the Nepali text on the Nepali edition.
    title: title || title_np,
    title_np,
    body: '',
    body_np: '',
    category: Number(formData.get('category')),
    scope_level: (String(formData.get('scope_level') ?? '') || 'national') as ScopeLevel,
    ward: formData.get('ward') ? Number(formData.get('ward')) : null,
    status: 'published',
    is_breaking: true,
    edition: toApiEdition(edition),
  };
  if (!payload.title || !payload.category) {
    return formFailure(
      t('Headline and category are required.', 'शीर्षक र विधा अनिवार्य छन्।'),
      formData,
      payload.category ? undefined : { category: t('Choose a category.', 'विधा छान्नुहोस्।') },
    );
  }

  try {
    await createNews(payload, session.accessToken);
    await flashToast(
      t('Breaking news published — add the full details from My Articles.', 'ताजा खबर प्रकाशित भयो — पूरा विवरण "मेरा समाचार" बाट थप्नुहोस्।'),
    );
  } catch (error) {
    if (error instanceof ApiError) {
      return formFailure(
        apiErrorMessage(
          error,
          t('Could not publish the breaking news — check your details.', 'ताजा खबर प्रकाशित गर्न सकिएन — विवरण जाँच गर्नुहोस्।'),
        ),
        formData,
        fieldErrorsFrom(error, lang),
      );
    }
    throw error;
  }

  revalidateNews();
  if (session.scope === 'admin') revalidatePath('/dashboard/superadmin', 'layout');
  redirect(staffHome(session.scope, edition));
}

export async function updateNewsAction(
  edition: Edition,
  slug: string,
  _prev: NewsFormState,
  formData: FormData,
): Promise<NewsFormState> {
  const session = await getStaffSession(edition);
  const lang = actionLang(session.scope, edition);
  if (!session.accessToken) return formFailure(pickBilingual('You must be logged in.', 'तपाईं लग इन हुनुपर्छ।', lang), formData);

  const { ward, ...payload } = payloadFromFormData(formData);
  const emergency = formData.get('emergency') === '1';

  try {
    // The form's location cascade starts empty on an edit (it can't
    // pre-select the saved ward), so an untouched one means "keep the
    // article's ward", not "clear it".
    const article = await updateNews(slug, edition, ward ? { ...payload, ward } : payload, session.accessToken);
    await flashArticleToast(article, lang, formData.get('was_published') === '1', emergency);
  } catch (error) {
    if (error instanceof ApiError) {
      return failure(
        apiErrorMessage(error, pickBilingual('Could not save changes.', 'परिवर्तन सुरक्षित गर्न सकिएन।', lang)),
        formData,
        lang,
        fieldErrorsFrom(error, lang),
      );
    }
    throw error;
  }

  revalidateNews();
  if (session.scope === 'admin') {
    revalidatePath('/dashboard/superadmin', 'layout');
    redirect(staffHome(session.scope, edition));
  }
  return { error: null };
}

/** `scope` is the article's own edition for a reporter deleting their own
 * article, or `'admin'` for the superadmin's cross-edition news table — each
 * reads a different session cookie (lib/session.ts). `edition` is always the
 * article's edition: a slug is only unique within one. */
export async function deleteNewsAction(scope: SessionScope, edition: Edition, slug: string): Promise<void> {
  const session = await getSession(scope);
  if (!session.accessToken) return;

  await deleteNews(slug, edition, session.accessToken);
  revalidateNews();
  if (scope === 'admin') revalidatePath('/dashboard/superadmin', 'layout');
}

/** Superadmin takes a story off the header's breaking bar; it stays published
 * and moves to its category feed — or, for a headline-only story, stays hidden
 * until its details are written (Django's feeds skip a story with no body). */
export async function removeFromBreakingAction(edition: Edition, slug: string): Promise<void> {
  const session = await getSession('admin');
  if (!session.accessToken) return;

  try {
    const article = await updateNews(slug, edition, { is_breaking: false }, session.accessToken);
    await flashToast(
      article.body.trim() || article.body_np.trim()
        ? 'Removed from the breaking news bar — it now shows in its category.'
        : 'Removed from the breaking news bar — it shows in its category once you write its details.',
    );
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    await flashToast(apiErrorMessage(error, 'Could not remove it from the breaking news bar.'), 'error');
    return;
  }
  revalidateNews();
  revalidatePath('/dashboard/superadmin', 'layout');
}

/** Superadmin takes a story off the homepage banner; it stays published and
 * moves back to its category feed. */
export async function removeFromBannerAction(edition: Edition, slug: string): Promise<void> {
  const session = await getSession('admin');
  if (!session.accessToken) return;

  try {
    await updateNews(slug, edition, { is_banner: false }, session.accessToken);
    await flashToast('Removed from the banner — it now shows in its category.');
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    await flashToast(apiErrorMessage(error, 'Could not remove it from the banner.'), 'error');
    return;
  }
  revalidateNews();
  revalidatePath('/dashboard/superadmin', 'layout');
}

/** Ward reporter hands a draft off to their district reporter. */
export async function submitForReviewAction(edition: Edition, slug: string): Promise<void> {
  const session = await getStaffSession(edition);
  if (!session.accessToken) return;

  await updateNews(slug, edition, { status: 'pending_review' }, session.accessToken);
  await flashToast(
    pickBilingual('Article submitted for review.', 'समाचार समीक्षाका लागि पठाइयो।', actionLang(session.scope, edition)),
    'info',
  );
  revalidateNews();
}

/** District reporter's (or the superadmin's) approve/reject decision on a
 * submission in their queue. A superadmin has no edition session, so
 * getStaffSession falls back to the 'admin' one. */
export async function reviewArticleAction(
  edition: Edition,
  slug: string,
  decision: ReviewDecision,
  _prev: NewsFormState,
  formData: FormData,
): Promise<NewsFormState> {
  const session = await getStaffSession(edition);
  const t = (en: string, np: string) => pickBilingual(en, np, actionLang(session.scope, edition));
  if (!session.accessToken) return { error: t('You must be logged in.', 'तपाईं लग इन हुनुपर्छ।') };

  const note = String(formData.get('note') ?? '').trim();

  try {
    await reviewArticle(slug, edition, decision, note, session.accessToken);
    await (decision === 'approved'
      ? flashToast(t('Article approved and published.', 'समाचार स्वीकृत भई प्रकाशित भयो।'))
      : flashToast(t('Article rejected — the reporter will see your note.', 'समाचार अस्वीकृत गरियो — रिपोर्टरले तपाईंको टिप्पणी देख्नेछन्।'), 'info'));
  } catch (error) {
    if (error instanceof ApiError) return { error: apiErrorMessage(error, t('Could not save your decision.', 'तपाईंको निर्णय सुरक्षित गर्न सकिएन।')) };
    throw error;
  }

  revalidateNews();
  revalidatePath('/dashboard/superadmin', 'layout');
  return { error: null };
}

/** The full-article review page's decision — same as `reviewArticleAction`,
 * then back to the queue it was opened from (`returnTo` is bound server-side
 * by the page, never read from the form). */
export async function reviewAndReturnAction(
  returnTo: string,
  edition: Edition,
  slug: string,
  decision: ReviewDecision,
  prev: NewsFormState,
  formData: FormData,
): Promise<NewsFormState> {
  const result = await reviewArticleAction(edition, slug, decision, prev, formData);
  if (result.error) return result;
  redirect(returnTo);
}

/** Superadmin comment moderation — approving a comment is what makes it
 * appear under its article. */
export async function moderateCommentAction(id: number, status: 'approved' | 'rejected'): Promise<void> {
  const session = await getSession('admin');
  if (!session.accessToken) return;

  await moderateComment(id, status, session.accessToken);
  await (status === 'approved' ? flashToast('Comment approved and published.') : flashToast('Comment rejected.', 'info'));
  revalidatePath('/dashboard/superadmin', 'layout');
}

export interface CategoryFormState {
  status: 'idle' | 'success' | 'error';
  message: string | null;
  fieldErrors?: Record<string, string>;
}

/** Every page shows categories (header menu, footer, homepage sections, the
 * dashboard filters) — expire the cached list and re-render them all. */
function refreshCategories() {
  updateTag(CATEGORIES_TAG);
  revalidatePath('/[edition]', 'layout');
  revalidatePath('/dashboard/superadmin', 'layout');
}

function categoryPayload(formData: FormData): CategoryWritePayload {
  const parent = Number(formData.get('parent'));
  return {
    name: String(formData.get('name') ?? '').trim(),
    name_np: String(formData.get('name_np') ?? '').trim(),
    slug: String(formData.get('slug') ?? '').trim(),
    parent: parent > 0 ? parent : null,
    edition: formData.get('edition') === 'ne' ? 'ne' : 'en',
    show_in_menu: formData.get('show_in_menu') === 'on',
    menu_order: Math.max(0, Math.trunc(Number(formData.get('menu_order')) || 0)),
  };
}

/** Superadmin Categories page: creates a category, or (with `id` bound) edits one. */
export async function saveCategoryAction(id: number | null, _prev: CategoryFormState, formData: FormData): Promise<CategoryFormState> {
  const session = await getSession('admin');
  if (!session.accessToken) return { status: 'error', message: 'Please log in again.' };

  const payload = categoryPayload(formData);
  if (!payload.name) return { status: 'error', message: 'Enter a name.', fieldErrors: { name: 'Required.' } };

  try {
    if (id === null) await createCategory(payload, session.accessToken);
    else await updateCategory(id, payload, session.accessToken);
  } catch (error) {
    if (error instanceof ApiError) {
      return { status: 'error', message: apiErrorMessage(error, 'Could not save the category.'), fieldErrors: apiFieldErrors(error) };
    }
    throw error;
  }

  refreshCategories();
  return { status: 'success', message: id === null ? `Category “${payload.name}” added.` : 'Saved.' };
}

/** `id` and `edition` are bound by the category row. */
export async function deleteCategoryAction(id: number, edition: 'en' | 'ne'): Promise<void> {
  const session = await getSession('admin');
  if (!session.accessToken) return;

  try {
    await deleteCategory(id, edition, session.accessToken);
    await flashToast('Category deleted.');
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    await flashToast(apiErrorMessage(error, 'Could not delete the category.'), 'error');
  }
  refreshCategories();
}
