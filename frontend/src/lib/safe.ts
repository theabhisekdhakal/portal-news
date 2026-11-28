/**
 * Wraps a Django API call so a down/unreachable backend degrades a page
 * instead of crashing it (important during local frontend-only development,
 * before Docker/Postgres/Redis are wired up — see backend ARCHITECTURE.md §7).
 */
export async function safely<T>(promise: Promise<T>, fallback: T): Promise<T> {
  try {
    return await promise;
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('[api] request failed, using fallback:', error);
    }
    return fallback;
  }
}
