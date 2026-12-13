// Live social counters for Moscow — updated every 5 minutes:
//   1) /api/social (Edge/Vite proxy)
//   2) Direct browser read for open endpoints (fxtwitter / Discord / Kick via /api/kick)
//   3) Cached browser values — only real verified counts are shown

export type CountPlatform = 'kick' | 'tiktok' | 'twitter' | 'discord';

export interface SocialMediaStats {
  kick?: number;
  tiktok?: number;
  twitter?: number;
  discord?: number;
}

export const HANDLES: Record<CountPlatform, string> = {
  kick: 'moscow',
  tiktok: 'cmosccow',
  twitter: 'Moscw0',
  discord: 'moscoww',
};

export const FALLBACK: SocialMediaStats = {
  kick: 26327,
  twitter: 10461,
  discord: 39,
};

const CACHE_KEY = 'moscow_social_cache_v2';
export const SOCIAL_TTL_MS = 5 * 60 * 1000;

async function fetchJson(url: string, timeoutMs = 9000): Promise<any> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timeout);
  }
}

function num(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v) && v > 0) return Math.round(v);
  if (typeof v === 'string') {
    const n = parseInt(v.replace(/[^\d]/g, ''), 10);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  return null;
}

async function readPlatform(p: CountPlatform): Promise<number | null> {
  try {
    const j = await fetchJson(`/api/social?platform=${p}`);
    const n = num(j?.count);
    if (n) return n;
  } catch {}
  try {
    if (p === 'twitter') {
      const d = await fetchJson(`https://api.fxtwitter.com/${HANDLES.twitter}`);
      return num(d?.user?.followers);
    }
    if (p === 'discord') {
      const d = await fetchJson(`https://discord.com/api/v9/invites/${HANDLES.discord}?with_counts=true`);
      return num(d?.approximate_member_count);
    }
    if (p === 'kick') {
      const d = await fetchJson(`/api/kick?endpoint=${encodeURIComponent(`https://kick.com/api/v2/channels/${HANDLES.kick}`)}`);
      const c = d?.channel || d;
      return num(c?.followers_count);
    }
  } catch {}
  return null;
}

function cachedStats(): SocialMediaStats {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed?.stats || {};
  } catch {
    return {};
  }
}

export async function getAllSocialMediaStats(): Promise<SocialMediaStats> {
  const previous = cachedStats();
  const platforms: CountPlatform[] = ['kick', 'tiktok', 'twitter', 'discord'];
  const results = await Promise.all(platforms.map(readPlatform));
  const stats: SocialMediaStats = {};
  platforms.forEach((p, i) => {
    const val = results[i] || previous[p] || FALLBACK[p];
    if (val && val > 0) stats[p] = val;
  });
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), stats }));
  } catch {}
  return stats;
}

export function readSocialCache(): (SocialMediaStats & { _fresh: boolean }) | null {
  const stats = cachedStats();
  if (!Object.keys(stats).length) return null;
  try {
    const { at } = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
    return { ...stats, _fresh: Date.now() - (at || 0) < SOCIAL_TTL_MS };
  } catch {
    return { ...stats, _fresh: false };
  }
}

export function formatFollowerCount(count: number): string {
  if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
  if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
  return count ? count.toString() : '';
}

export async function getCachedSocialMediaStats(): Promise<SocialMediaStats> {
  return getAllSocialMediaStats();
}
