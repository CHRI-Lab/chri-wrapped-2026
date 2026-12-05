// Polite fetch: 1 request/second, retries on 429/5xx (honouring Retry-After), on-disk cache.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const backoff = (attempt: number) => Math.min(60_000, 2000 * 2 ** attempt);
const TIMEOUT_MS = 30_000;
const short = (u: string) => u.replace(/token=[^&]+/, 'token=***').replace(/^https:\/\/[^/]+/, '').slice(0, 90);

export class PoliteClient {
  private last = 0;
  constructor(private cacheDir: string, private minGapMs = 1000, private headers: Record<string, string> = {}) {
    fs.mkdirSync(cacheDir, { recursive: true });
  }

  private cachePath(key: string) { return path.join(this.cacheDir, crypto.createHash('sha1').update(key).digest('hex') + '.json'); }

  async json<T>(url: string, init: { method?: string; body?: unknown; cacheKey?: string; noCache?: boolean; headers?: Record<string, string> } = {}): Promise<T> {
    const key = init.cacheKey ?? `${init.method ?? 'GET'} ${url} ${init.body ? JSON.stringify(init.body) : ''}`;
    const file = this.cachePath(key);
    if (!init.noCache && fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8')) as T;
    for (let attempt = 0; attempt < 8; attempt++) {
      const wait = this.last + this.minGapMs - Date.now();
      if (wait > 0) await sleep(wait);
      this.last = Date.now();
      let res: Response;
      try {
        res = await fetch(url, { method: init.method ?? 'GET', headers: { ...this.headers, ...(init.headers ?? {}), ...(init.body ? { 'content-type': 'application/json' } : {}) }, body: init.body ? JSON.stringify(init.body) : undefined, signal: AbortSignal.timeout(TIMEOUT_MS) });
      } catch (err) {
        console.warn(`  ! ${(err as Error).name === 'TimeoutError' ? 'timeout' : 'network error'} on ${short(url)}, retry ${attempt + 1}/8`);
        await sleep(backoff(attempt)); continue;
      }
      if (res.status === 429 || res.status >= 500) {
        const ra = Number(res.headers.get('retry-after'));
        const ms = Number.isFinite(ra) && ra > 0 ? Math.min(ra * 1000, 120_000) : backoff(attempt);
        console.warn(`  ! HTTP ${res.status} on ${short(url)}, waiting ${Math.round(ms / 1000)}s (retry ${attempt + 1}/8)`);
        await sleep(ms);
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url.replace(/token=[^&]+/, 'token=***')}`);
      const data = (await res.json()) as T;   // body read is covered by the same timeout signal
      fs.writeFileSync(file, JSON.stringify(data));
      return data;
    }
    throw new Error(`Gave up after retries: ${url}`);
  }

  async text(url: string): Promise<string | null> {
    const file = this.cachePath(`TEXT ${url}`);
    if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8')) as string | null;
    const wait = this.last + this.minGapMs - Date.now();
    if (wait > 0) await sleep(wait);
    this.last = Date.now();
    let out: string | null = null;
    try { const r = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) }); if (r.ok && /html|text/.test(r.headers.get('content-type') ?? '')) out = await r.text(); } catch { out = null; }
    fs.writeFileSync(file, JSON.stringify(out));
    return out;
  }
}
