// Remembers where a signed-out visitor was heading (e.g. a pre-filled trade form) so we can
// send them there after they sign in or finish signing up, instead of the dashboard home.
const KEY = 'post_login_redirect';

/** Only same-site dashboard paths are accepted, so this can never become an open redirect. */
const isSafe = (path: string | null): path is string =>
  !!path && path.startsWith('/dashboard') && !path.startsWith('//') && !path.includes('\\');

export function rememberPostLoginRedirect(path: string) {
  if (typeof window !== 'undefined' && isSafe(path)) sessionStorage.setItem(KEY, path);
}

/** Reads the remembered path without clearing it. */
export function peekPostLoginRedirect(fallback = '/dashboard'): string {
  if (typeof window === 'undefined') return fallback;
  const path = sessionStorage.getItem(KEY);
  return isSafe(path) ? path : fallback;
}

/** Forget the remembered path; called once the dashboard has loaded for a signed-in user. */
export function clearPostLoginRedirect() {
  if (typeof window !== 'undefined') sessionStorage.removeItem(KEY);
}

/** Routes a visitor to a trade URL, via login first when they are signed out. */
export function goToTrade(router: { push: (href: string) => void }, signedIn: boolean, tradeUrl: string) {
  if (signedIn) {
    router.push(tradeUrl);
    return;
  }
  rememberPostLoginRedirect(tradeUrl);
  router.push('/auth/login');
}
