export const demoUrl = '/app?demo=1';
export const loginUrl = '/app#/login';
export const signupUrl = '/app#/login?mode=signup';

export function resolveEntry({ pathname, search, hash }) {
  if (pathname === '/app' || pathname === '/app/') return { workspace: true };

  // Old workspace links and Supabase's root callbacks must still reach the app.
  const query = new URLSearchParams(search);
  const fragment = new URLSearchParams(hash.slice(1));
  const authCallback = ['code', 'error', 'error_code'].some((key) => query.has(key))
    || ['access_token', 'error', 'error_code'].some((key) => fragment.has(key));
  if (pathname === '/' && (hash.startsWith('#/') || authCallback)) {
    return { workspace: true, canonical: `/app${search}${hash}` };
  }
  return { workspace: false };
}
