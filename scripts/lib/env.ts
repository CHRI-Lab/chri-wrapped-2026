// Tiny .env reader (KEY=value lines). Values are never printed.
import fs from 'node:fs';

export function loadEnv(file = '.env'): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
      if (!m || line.trim().startsWith('#')) continue;
      out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  } catch { /* no .env */ }
  return { ...out, ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k in out || /^(S2_API_KEY|SLACK_USER_TOKEN|LENS_API_TOKEN|ALTMETRIC_API_KEY)$/.test(k)).map(([k, v]) => [k, v ?? ''])) };
}
