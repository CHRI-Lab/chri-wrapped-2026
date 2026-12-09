import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const sample = process.env.RESEARCH === 'sample';
const researchFile = sample ? 'content/research.sample.json' : 'content/research.json';

// Content files ship to the browser as data. Strip what is only for building and reviewing:
// "_"-prefixed notes, the paper include/exclude lists (with their reasons) and author profile ids.
const BUILD_ONLY_KEYS = new Set(['s2Ids']);
function stripInternal(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(stripInternal);
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v as Record<string, unknown>)
      .filter(([k]) => !k.startsWith('_') && !BUILD_ONLY_KEYS.has(k))
      .map(([k, x]) => [k, stripInternal(x)]));
  }
  return v;
}
const stripContent = {
  name: 'strip-internal-content',
  enforce: 'pre' as const,
  transform(code: string, id: string) {
    if (process.env.VITEST) return null;   // tests read the full files
    if (!/content[\\/](2026|authors|research(\.sample)?)\.json$/.test(id)) return null;
    const out = stripInternal(JSON.parse(code)) as Record<string, unknown>;
    // 2026.json's top-level `papers` is research-script config (include/exclude lists with reasons)
    // `manuscripts` lists unpublished co-written work; only the network links built from it ship
    if (/2026\.json$/.test(id)) { delete out.papers; delete out.manuscripts; }
    return { code: JSON.stringify(out), map: null };
  },
};

export default defineConfig({
  plugins: [stripContent],
  base: './',
  resolve: { alias: { '@research': fileURLToPath(new URL(researchFile, import.meta.url)) } },
  build: { target: 'es2020', assetsInlineLimit: 0, chunkSizeWarningLimit: 400 },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
} as any);
