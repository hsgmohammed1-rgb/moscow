// Vercel Edge Function — Live Moderator X Profile Reader
// GET /api/mods?handle=ixravii (or without handle -> returns all roster mods)
// Uses fxtwitter first, then r.jina.ai X profile parser so avatars, banners, names, and bios stay fresh.

export const config = {
  runtime: 'edge',
};

const ROSTER_HANDLES = ['ixravii', 'faisalf04919631', 'shp7_r', '16leen0', 'i5joud', '305_rayan1', 'ialllk'] as const;

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

export interface LiveModData {
  handle: string;
  name: string;
  avatar: string;
  banner: string;
  bio: string;
  followers: number | null;
  live: boolean;
}

function parseCompact(input: unknown): number | null {
  if (typeof input === 'number' && Number.isFinite(input)) return Math.round(input);
  const s = String(input ?? '').replace(/,/g, '').trim();
  const m = s.match(/([\d.]+)\s*([KMB])?/i);
  if (!m) return null;
  let n = parseFloat(m[1]);
  if (!Number.isFinite(n)) return null;
  const u = (m[2] || '').toUpperCase();
  if (u === 'K') n *= 1e3;
  else if (u === 'M') n *= 1e6;
  else if (u === 'B') n *= 1e9;
  return Math.round(n);
}

async function fetchWithTimeout(url: string, timeoutMs = 11000, headers: Record<string, string> = {}) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), timeoutMs);
  try {
    return await fetch(url, { headers: { 'User-Agent': UA, ...headers }, signal: c.signal });
  } finally {
    clearTimeout(t);
  }
}

async function fromFxTwitter(handle: string): Promise<LiveModData | null> {
  try {
    const r = await fetchWithTimeout(`https://api.fxtwitter.com/${handle}`, 6000, { Accept: 'application/json' });
    if (!r.ok) return null;
    const j = await r.json();
    const u = j?.user;
    if (!u) return null;
    return {
      handle: u.screen_name || handle,
      name: u.name || handle,
      avatar: (u.avatar_url || '').replace('_normal.', '_400x400.'),
      banner: u.banner_url ? `${String(u.banner_url).replace(/\/$/, '')}/1500x500` : '',
      bio: u.description || '',
      followers: typeof u.followers === 'number' ? u.followers : null,
      live: true,
    };
  } catch {
    return null;
  }
}

function parseJinaMarkdown(handle: string, md: string): LiveModData | null {
  if (!md || !md.includes('Title:')) return null;
  const titleMatch = md.match(/^Title:\s*(.+?)\s*\(@([^)]+)\)\s+on\s+X/m);
  const name = titleMatch?.[1]?.trim() || handle;
  const screenName = titleMatch?.[2]?.trim() || handle;

  const bannerMatch = md.match(/profile banner\]\((https:\/\/pbs\.twimg\.com\/profile_banners\/[^)]+)\)/i);
  const avatarMatch = md.match(new RegExp(`@${handle}\\]\\((https:\\/\\/pbs\\.twimg\\.com\\/profile_images\\/[^)]+)\\)`, 'i'))
    || md.match(/profile_images\/[^\s)]+/i);

  let avatar = '';
  if (avatarMatch) {
    avatar = avatarMatch[1] || `https://pbs.twimg.com/${avatarMatch[0]}`;
    avatar = avatar.replace('_normal.', '_400x400.');
  }

  const banner = bannerMatch?.[1] || '';

  // Followers
  const followersMatch = md.match(/\[([\d.,]+[KMB]?)\s+Followers\]/i);
  const followers = followersMatch ? parseCompact(followersMatch[1]) : null;

  // Bio extraction: lines after `@handle` and before `[Joined`, `[... Following]`, `## `, or `Mention`
  const lines = md.split(/\r?\n/);
  const handleIdx = lines.findIndex((l) => l.trim().toLowerCase() === `@${handle.toLowerCase()}`);
  const bioParts: string[] = [];
  if (handleIdx >= 0) {
    for (let i = handleIdx + 1; i < Math.min(lines.length, handleIdx + 12); i++) {
      const line = lines[i].trim();
      if (!line) continue;
      if (
        line.startsWith('[Joined ') ||
        line.includes('Following]') ||
        line.startsWith('## ') ||
        line.startsWith('Mention') ||
        line.startsWith('These posts are protected')
      ) {
        break;
      }
      // Clean markdown links like [#Scrap](https://...) -> #Scrap and [text](url) -> text
      const cleaned = line
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/\\([*_~`#])/g, '$1')
        .trim();
      if (cleaned && !/^https?:\/\//i.test(cleaned)) {
        bioParts.push(cleaned);
      }
    }
  }

  return {
    handle: screenName,
    name,
    avatar,
    banner,
    bio: bioParts.join(' · '),
    followers,
    live: true,
  };
}

async function fetchModProfile(handle: string): Promise<LiveModData | null> {
  const fx = await fromFxTwitter(handle);
  if (fx) return fx;
  try {
    const r = await fetchWithTimeout(`https://r.jina.ai/https://x.com/${handle}`, 14000, {
      Accept: 'text/plain',
      'X-Return-Format': 'markdown',
    });
    if (!r.ok) return null;
    const text = await r.text();
    return parseJinaMarkdown(handle, text);
  } catch {
    return null;
  }
}

export default async function handler(request: Request) {
  const { searchParams } = new URL(request.url);
  const handle = (searchParams.get('handle') || '').replace(/^@/, '').trim();

  if (handle) {
    const data = await fetchModProfile(handle);
    if (!data) {
      return new Response(JSON.stringify({ error: 'failed', handle }), {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ user: data, updatedAt: new Date().toISOString() }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 's-maxage=120, stale-while-revalidate=300',
      },
    });
  }

  const results = await Promise.all(ROSTER_HANDLES.map((h) => fetchModProfile(h)));
  const map: Record<string, LiveModData> = {};
  ROSTER_HANDLES.forEach((h, i) => {
    if (results[i]) map[h.toLowerCase()] = results[i]!;
  });
  return new Response(JSON.stringify({ users: map, updatedAt: new Date().toISOString() }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 's-maxage=120, stale-while-revalidate=300',
    },
  });
}
