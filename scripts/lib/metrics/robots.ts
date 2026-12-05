// Robot mentions in 2026 titles and abstracts, from the editable alias list in scripts/robots.json.
export interface RobotAliases { name: string; aliases: string[] }

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function aliasRegex(aliases: string[]): RegExp {
  // whole word, case-insensitive; works for aliases ending in symbols (e.g. "TIAGo++")
  const alts = [...aliases].sort((a, b) => b.length - a.length).map(esc).join('|');
  return new RegExp(`(?<![A-Za-z0-9])(?:${alts})(?![A-Za-z0-9])`, 'i');
}

export function robotMentions(papers: { id: string; title: string; abstract?: string | null }[], robots: RobotAliases[], extraNames: string[] = []): { name: string; paperIds: string[] }[] {
  const out = robots.map((r) => {
    const re = aliasRegex([r.name, ...r.aliases]);
    return { name: r.name, paperIds: papers.filter((p) => re.test(`${p.title}\n${p.abstract ?? ''}`)).map((p) => p.id) };
  });
  for (const n of extraNames) if (!out.some((r) => r.name.toLowerCase() === n.toLowerCase())) out.push({ name: n, paperIds: [] });
  // keep the lab's own robots (extraNames) always; other robots only when a paper mentions them
  const keep = new Set(extraNames.map((n) => n.toLowerCase()));
  return out.filter((r) => r.paperIds.length > 0 || keep.has(r.name.toLowerCase())).sort((a, b) => b.paperIds.length - a.paperIds.length || a.name.localeCompare(b.name));
}
