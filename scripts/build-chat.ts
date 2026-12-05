// Build-time chat data. Run by hand:  npm run chat  [-- --confirm-mapping]
// Adds an aggregate-only `chat` block to content/research.json. Message text is never stored or printed.
// Needs SLACK_USER_TOKEN in .env (scopes: channels:history, channels:read, reactions:read, users:read;
// users:read.email as well to map members by email — otherwise put Slack user IDs in scripts/members-private.json).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Member, Research } from '../src/types';
import { loadEnv } from './lib/env';
import { PoliteClient } from './lib/http';
import { chatEdges, emojiCounts, mostLoved, sharers, type ChannelData, type SlackMsg } from './lib/chat';
import { chatReport } from './lib/report';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = <T>(p: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')) as T;
const FROM = '2026-01-01';

interface SlackUser { id: string; name: string; deleted?: boolean; is_bot?: boolean; real_name?: string; profile?: { email?: string; real_name?: string; display_name?: string } }

class Slack {
  private http: PoliteClient;
  constructor(private token: string) { this.http = new PoliteClient(path.join(ROOT, '.cache/slack'), 1000); }
  async call<T>(method: string, params: Record<string, string | number>): Promise<T> {
    const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();
    // the token goes in the header, never the URL / cache key
    const url = `https://slack.com/api/${method}?${qs}`;
    const r = await this.http.json<T & { ok: boolean; error?: string }>(url, { cacheKey: `slack ${method} ${qs}`, headers: { authorization: `Bearer ${this.token}` } });
    if (!r.ok) throw new Error(`Slack ${method}: ${r.error}`);
    return r;
  }
  async paged<T>(method: string, params: Record<string, string | number>, key: string): Promise<T[]> {
    const out: T[] = []; let cursor = '';
    for (let i = 0; i < 500; i++) {
      const r = await this.call<Record<string, unknown> & { response_metadata?: { next_cursor?: string } }>(method, { ...params, limit: 200, ...(cursor ? { cursor } : {}) });
      out.push(...((r[key] as T[]) ?? []));
      cursor = r.response_metadata?.next_cursor ?? '';
      if (!cursor) break;
    }
    return out;
  }
}

async function main() {
  const env = loadEnv(path.join(ROOT, '.env'));
  const token = env.SLACK_USER_TOKEN;
  if (!token) { console.log('No Slack access — chat layer skipped; pages fall back.'); return; }
  const confirm = process.argv.includes('--confirm-mapping');
  const members = rd<{ members: Member[] }>('content/authors.json').members;
  const privFile = path.join(ROOT, 'scripts/members-private.json');
  if (!fs.existsSync(privFile)) {
    console.error('scripts/members-private.json is missing. Copy scripts/members-private.example.json and fill in each member\'s Slack email (or Slack user ID).');
    process.exit(1);
  }
  const priv = JSON.parse(fs.readFileSync(privFile, 'utf8')) as Record<string, string>;
  const slack = new Slack(token);

  const users = await slack.paged<SlackUser>('users.list', {}, 'members');
  const byEmail = new Map(users.filter((u) => u.profile?.email).map((u) => [u.profile!.email!.toLowerCase(), u]));
  if (!byEmail.size) console.warn('! users.list returned no emails (token lacks users:read.email). Use Slack user IDs in members-private.json.');
  const slackToMember = new Map<string, string>();
  console.log('\nMember ↔ Slack mapping (please confirm):');
  for (const m of members) {
    const key = priv[m.id];
    const u = key ? (/^[UW][A-Z0-9]+$/.test(key) ? users.find((x) => x.id === key) : byEmail.get(key.toLowerCase())) : undefined;
    if (u) slackToMember.set(u.id, m.id);
    console.log(`  ${m.name.padEnd(26)} ${u ? `${u.id}  ${u.profile?.real_name || u.real_name || u.name}` : '— not mapped'}`);
  }
  if (!confirm) { console.log('\nRe-run with  npm run chat -- --confirm-mapping  once the mapping is right. Nothing written.'); return; }

  const fromTs = Date.parse(`${FROM}T00:00:00Z`) / 1000;
  const toTs = Date.now() / 1000;
  const chans = (await slack.paged<{ id: string; name: string; is_archived?: boolean }>('conversations.list', { types: 'public_channel', exclude_archived: 'false' }, 'channels'));
  const channels: ChannelData[] = [];
  const skipped: string[] = [];
  for (const c of chans) {
    let messages: SlackMsg[];
    try { messages = await slack.paged<SlackMsg>('conversations.history', { channel: c.id, oldest: fromTs }, 'messages'); }
    catch (e) { skipped.push(`#${c.name} (${(e as Error).message})`); continue; }
    const replies: Record<string, SlackMsg[]> = {};
    for (const m of messages) if ((m.reply_count ?? 0) > 0) {
      try { replies[m.ts] = await slack.paged<SlackMsg>('conversations.replies', { channel: c.id, ts: m.ts, oldest: fromTs }, 'messages'); } catch { /* thread gone */ }
    }
    channels.push({ id: c.id, name: c.name, messages, replies });
  }
  const excluded = new Set(members.filter((m) => m.excludeFromChat).map((m) => m.id));
  const scope = { slackToMember, excluded, fromTs, toTs };
  const edges = chatEdges(channels, scope);
  const emoji = emojiCounts(channels, scope).slice(0, 10);
  const sh = sharers(channels, scope, 5);
  const moments = mostLoved(channels, scope, 10);
  const nodes = members.filter((m) => !excluded.has(m.id) && [...slackToMember.values()].includes(m.id)).map((m) => m.id);

  const file = path.join(ROOT, 'content/research.json');
  const R = JSON.parse(fs.readFileSync(file, 'utf8')) as Research;
  R.chat = { window: [FROM, new Date().toISOString().slice(0, 10)], nodes, edges, emoji, sharers: sh.map(({ memberId, topic }) => ({ memberId, topic })), moments };
  R.reviewed = false;
  fs.writeFileSync(file, JSON.stringify(R, null, 2) + '\n');

  const name = (id: string) => members.find((m) => m.id === id)?.name ?? id;
  console.log('\n' + chatReport(R.chat, name).join('\n'));
  console.log(`  sharer counts: ${sh.map((s) => `${name(s.memberId)} ${s.count}`).join(', ')}`);
  const H = rd<{ moments: { headlines: Record<string, string> } }>('content/2026.json');
  console.log('\n== Most-loved moments (write a headline for each in content/2026.json → moments.headlines, keyed by ts) ==');
  for (const m of moments) console.log(`  ${m.ts.padEnd(18)} ${m.month}  ${String(m.total).padStart(3)}  ${m.top.map((e) => e.char ?? `:${e.name}:`).join(' ').padEnd(8)} ${H.moments.headlines[m.ts] ? `✓ "${H.moments.headlines[m.ts]}"` : '— needs a headline (open it in the channel to see which post it is)'}`);
  if (skipped.length) console.log(`  channels skipped: ${skipped.join(', ')}`);
  console.log(`\nWrote the chat block to content/research.json (reviewed reset to false). Raw responses are in .cache/slack/ only.`);
}

main().catch((e) => { console.error(String(e).replace(/xox[a-z]-[A-Za-z0-9-]+/g, 'xox?-***')); process.exit(1); });
