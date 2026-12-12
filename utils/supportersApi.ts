// Tip leaderboard for Moscow — Creators.sa unified leaderboard (names + rank)
// Goes through /api/kick proxy first (no CORS), then direct, then stale cache.

import { kickFetch } from './kickApi';

export interface TipDonor {
  name: string;
  rank: number;
}

export type TipInterval = 'all' | 'week' | 'month';
export type TipSource = 'creators';

const CREATORS_BASE = 'https://api.creators.sa/v1/kebab/unified/moscow/leaderboard';

const CACHE_PREFIX = 'moscow_tipboard_';
export const TIP_TTL_MS = 5 * 60 * 1000;

const DURATION_OF: Record<TipInterval, string> = {
  all: 'lifetime',
  month: 'monthly',
  week: 'weekly',
};

function cacheKey(interval: TipInterval): string {
  return `${CACHE_PREFIX}creators_${interval}`;
}

function normalizeCreators(input: any): TipDonor[] {
  const arr = Array.isArray(input) ? input : Array.isArray(input?.data) ? input.data : [];
  return arr
    .filter((d: any) => d && typeof d.uname === 'string' && d.uname.trim())
    .map((d: any, i: number) => ({ name: d.uname.trim(), rank: Number(d.rank) || i + 1 }))
    .slice(0, 10);
}

function writeCache(key: string, list: TipDonor[]): void {
  try {
    localStorage.setItem(key, JSON.stringify({ at: Date.now(), list }));
  } catch {}
}

export async function getTipLeaderboard(_source: TipSource, interval: TipInterval): Promise<TipDonor[]> {
  const key = cacheKey(interval);
  const url = `${CREATORS_BASE}?limit=10&duration=${DURATION_OF[interval]}`;

  // 1) server proxy
  try {
    const list = normalizeCreators(await kickFetch(url));
    if (list.length) {
      writeCache(key, list);
      return list;
    }
  } catch {}
  // 2) direct
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 9000);
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    clearTimeout(t);
    if (res.ok) {
      const list = normalizeCreators(await res.json());
      if (list.length) {
        writeCache(key, list);
        return list;
      }
    }
  } catch {}
  // 3) stale cache
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const { list } = JSON.parse(raw);
      if (Array.isArray(list) && list.length) return list;
    }
  } catch {}
  return [];
}
