import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const exposedName = /^VITE_.*(?:SERVICE_ROLE|SUPABASE_(?:SECRET|ACCESS_TOKEN)|TURNSTILE_SECRET)/i;

export function assertBrowserEnvironment(env) {
  if (Object.keys(env).some((name) => exposedName.test(name))) {
    throw new Error('A server-only credential has a VITE_ prefix. Remove the prefix before building.');
  }
}

function isPrivilegedJwt(token) {
  try {
    const { role } = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
    return ['service_role', 'supabase_admin'].includes(role);
  } catch {
    return false;
  }
}

export function assertNoClientSecrets(source, env) {
  const serverSecrets = [env.SUPABASE_SERVICE_ROLE_KEY, env.SUPABASE_SECRET_KEY, env.SUPABASE_ACCESS_TOKEN, env.TURNSTILE_SECRET_KEY];
  if (serverSecrets.some((secret) => secret && source.includes(secret))
    || /\bsb_secret_[A-Za-z0-9_-]{12,}/.test(source)
    || [...source.matchAll(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g)].some(([token]) => isPrivilegedJwt(token))) {
    throw new Error('A server-only credential was found in the client build.');
  }
}

export function protectClientOutput(env) {
  return {
    name: 'shelfsense-client-secret-check',
    apply: 'build',
    enforce: 'post',
    writeBundle({ dir }) {
      for (const file of readdirSync(dir, { recursive: true, withFileTypes: true })) {
        if (file.isFile() && /\.(?:js|mjs|css|html|json|map|webmanifest|txt)$/i.test(file.name)) {
          assertNoClientSecrets(readFileSync(join(file.parentPath, file.name), 'utf8'), env);
        }
      }
    },
  };
}
