import React, { useEffect, useState } from 'react';
import type { Language } from '../types';

// ============================================================
//  MODERATORS — المشرفون (تحديث حي من /api/mods كل مرة)
//  ixravii: المشرفة الرئيسية (الأولى) · faisalf04919631: المشرف الثاني — كلاهما بتاج
//  كل مشرف مصمم بلوحة ألوان متناسقة مع صورته وبانره مع الحفاظ على الطابع الداكن
// ============================================================

interface ModTheme {
  accent: string;
  accentSoft: string;
  glow: string;
  ring: string;
}

interface RosterEntry {
  x: string;
  isHead?: boolean;
  role?: { ar: string; en: string };
  fallbackName: string;
  fallbackBio: string;
  fallbackAvatar: string;
  fallbackBanner?: string;
  fallbackFollowers?: number | null;
  theme: ModTheme;
}

// المشرفون في القمة (بتاج) — الأول ثم الثاني
const LEAD_MODS: RosterEntry[] = [
  {
    x: 'ixravii',
    isHead: true,
    role: { ar: 'المشرفة الرئيسية', en: 'HEAD MODERATOR' },
    fallbackName: '𝑅𝑒𝑒𝑚',
    fallbackBio: '',
    fallbackAvatar: 'https://pbs.twimg.com/profile_images/2128632360467828736/JU-y1WjX_400x400.jpg',
    fallbackBanner: 'https://pbs.twimg.com/profile_banners/1850273419851702272/1796069331/1500x500',
    theme: {
      accent: '#38BDF8',
      accentSoft: '#BAE6FD',
      glow: '56, 189, 248',
      ring: 'conic-gradient(from 180deg, #FFFFFF, #38BDF8, #E2E8F0, #0284C7, #FFFFFF)',
    },
  },
  {
    x: 'faisalf04919631',
    role: { ar: 'المشرف الثاني', en: 'TOP MODERATOR' },
    fallbackName: 'LVL1ᴹᵀ | Faisal',
    fallbackBio: 'Level One & MT FiveM · Best streamers in the world 🌍🐐',
    fallbackAvatar: 'https://pbs.twimg.com/profile_images/2125363738282762240/D9IZBMUo_400x400.jpg',
    fallbackBanner: 'https://pbs.twimg.com/profile_banners/1437903164024492034/1791501398/1500x500',
    fallbackFollowers: 152,
    // لوحة ألوان مستخرجة من صورته وبانره (نحاسي دافئ)
    theme: {
      accent: '#C98A63',
      accentSoft: '#F5D9C6',
      glow: '201, 138, 99',
      ring: 'conic-gradient(from 180deg, #FFF3EA, #C98A63, #8A4B33, #E8B79A, #FFF3EA)',
    },
  },
];

const REGULAR_MODS: RosterEntry[] = [
  {
    x: 'shp7_r',
    fallbackName: 'ᴸᵛᴸ¹ ahad_r',
    fallbackBio: '555',
    fallbackAvatar: 'https://pbs.twimg.com/profile_images/2092251531265359872/0i2Xsa8L_400x400.jpg',
    fallbackBanner: 'https://pbs.twimg.com/profile_banners/1808112571452444672/1796200590/1500x500',
    theme: {
      accent: '#F59E0B',
      accentSoft: '#FDE68A',
      glow: '245, 158, 11',
      ring: 'conic-gradient(from 180deg, #FDE68A, #DC2626, #F59E0B, #78350F, #FDE68A)',
    },
  },
  {
    x: '16leen0',
    fallbackName: 'Leen',
    fallbackBio: 'mars',
    fallbackAvatar: 'https://pbs.twimg.com/profile_images/2086187124324225024/QImzSdFd_400x400.jpg',
    fallbackBanner: 'https://pbs.twimg.com/profile_banners/1322978324935823360/1645112289/1500x500',
    fallbackFollowers: 92,
    theme: {
      accent: '#E2E8F0',
      accentSoft: '#FFFFFF',
      glow: '226, 232, 240',
      ring: 'conic-gradient(from 180deg, #FFFFFF, #475569, #CBD5E1, #1E293B, #FFFFFF)',
    },
  },
  {
    x: 'i5joud',
    fallbackName: 'JOUD',
    fallbackBio: '#Scrap | ✮⋆˙ @vNorahx9 #LVL1 | #HIL · RIYADH',
    fallbackAvatar: 'https://pbs.twimg.com/profile_images/2128326195540271104/En4drlh6_400x400.jpg',
    fallbackBanner: 'https://pbs.twimg.com/profile_banners/1810736615985455104/1796267492/1500x500',
    fallbackFollowers: 402,
    theme: {
      accent: '#EAB308',
      accentSoft: '#FEF08A',
      glow: '234, 179, 8',
      ring: 'conic-gradient(from 180deg, #FEF08A, #DC2626, #CA8A04, #7F1D1D, #FEF08A)',
    },
  },
  {
    x: '305_rayan1',
    fallbackName: 'Rayan',
    fallbackBio: '',
    fallbackAvatar: 'https://pbs.twimg.com/profile_images/1742570970060148736/PY2l9TO7_400x400.jpg',
    theme: {
      accent: '#94A3B8',
      accentSoft: '#F1F5F9',
      glow: '148, 163, 184',
      ring: 'conic-gradient(from 180deg, #F1F5F9, #334155, #94A3B8, #0F172A, #F1F5F9)',
    },
  },
  {
    x: 'ialllk',
    fallbackName: 'َ',
    fallbackBio: 'Al Rayyan, Qatar',
    fallbackAvatar: 'https://pbs.twimg.com/profile_images/2115911414476849152/vg2E_4Hv_400x400.jpg',
    theme: {
      accent: '#0EA5E9',
      accentSoft: '#BAE6FD',
      glow: '14, 165, 233',
      ring: 'conic-gradient(from 180deg, #FFFFFF, #0EA5E9, #BAE6FD, #0369A1, #FFFFFF)',
    },
  },
];

interface ModProfile {
  name: string;
  handle: string;
  avatar: string;
  banner: string;
  bio: string;
  followers: number | null;
  live: boolean;
}

const CACHE_KEY = 'moscow_mods_live_v1';
const CACHE_TTL_MS = 3 * 60 * 1000;
const REFRESH_MS = 3 * 60 * 1000;

const compact = (n: number | null | undefined) => {
  if (n == null || !Number.isFinite(n)) return null;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return `${n}`;
};

function readCache(): { at: number; data: Record<string, ModProfile> } | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.data) return null;
    return parsed;
  } catch {
    return null;
  }
}

const XIconSmall: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className || 'w-3.5 h-3.5'} viewBox="0 0 24 24" fill="currentColor">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

const CrownSvg: React.FC<{ className?: string; style?: React.CSSProperties }> = ({ className, style }) => (
  <svg className={className} style={style} viewBox="0 0 24 24" fill="currentColor">
    <path d="M3 7.5l4.2 3.4L12 4.4l4.8 6.5L21 7.5l-1.7 10.2H4.7L3 7.5zm1.9 11.9h14.2v1.7H4.9v-1.7z" />
  </svg>
);

const ShieldIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className || 'w-3 h-3'} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
  </svg>
);

const ModeratorsSection: React.FC<{ lang: Language }> = ({ lang }) => {
  const [profiles, setProfiles] = useState<Record<string, ModProfile>>(() => readCache()?.data || {});
  const [syncing, setSyncing] = useState(true);
  const ar = lang === 'ar';

  useEffect(() => {
    let cancelled = false;
    const load = async (preferCache = true) => {
      const cached = readCache();
      if (preferCache && cached && Date.now() - cached.at < CACHE_TTL_MS) {
        setProfiles(cached.data);
        setSyncing(false);
        return;
      }
      let incoming: Record<string, ModProfile> = {};
      try {
        setSyncing(true);
        const res = await fetch('/api/mods');
        if (res.ok) {
          const json = await res.json();
          incoming = (json?.users || {}) as Record<string, ModProfile>;
        }
      } catch {
        /* static hosting fallback below */
      }

      // Static GitHub Pages fallback: query fxtwitter directly when /api/mods is unavailable
      if (Object.keys(incoming).length === 0) {
        const all = [...LEAD_MODS, ...REGULAR_MODS];
        const settled = await Promise.all(
          all.map(async (m) => {
            try {
              const r = await fetch(`https://api.fxtwitter.com/${m.x}`);
              if (!r.ok) return null;
              const j = await r.json();
              const u = j?.user;
              if (!u) return null;
              return {
                key: m.x.toLowerCase(),
                data: {
                  name: u.name || m.fallbackName,
                  handle: u.screen_name || m.x,
                  avatar: (u.avatar_url || m.fallbackAvatar).replace('_normal.', '_400x400.'),
                  banner: u.banner_url ? `${String(u.banner_url).replace(/\/$/, '')}/1500x500` : (m.fallbackBanner || ''),
                  bio: u.description || m.fallbackBio,
                  followers: typeof u.followers === 'number' ? u.followers : null,
                  live: true,
                } as ModProfile,
              };
            } catch {
              return null;
            }
          }),
        );
        settled.forEach((item) => {
          if (item) incoming[item.key] = item.data;
        });
      }

      if (!cancelled && Object.keys(incoming).length > 0) {
        setProfiles((prev) => {
          const merged = { ...prev, ...incoming };
          try {
            localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data: merged }));
          } catch {}
          return merged;
        });
      }
      if (!cancelled) setSyncing(false);
    };

    load(true);
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (!timer) timer = setInterval(() => load(false), REFRESH_MS);
    };
    const stop = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };
    const onVis = () => (document.visibilityState === 'visible' ? load(false) : stop());
    start();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelled = true;
      stop();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const resolve = (entry: RosterEntry): ModProfile => {
    const live = profiles[entry.x.toLowerCase()];
    return {
      name: live?.name || entry.fallbackName,
      handle: live?.handle || entry.x,
      avatar: live?.avatar || entry.fallbackAvatar,
      banner: live?.banner || entry.fallbackBanner || '',
      bio: live?.bio || entry.fallbackBio || '',
      followers: live?.followers ?? entry.fallbackFollowers ?? null,
      live: !!live,
    };
  };

  // ===== Top moderators (crowned) — ixravii أولاً ثم faisal =====
  return (
    <div className="w-full space-y-6 md:space-y-8">
      {/* Live sync indicator */}
      <div className={`h-[2px] w-full overflow-hidden rounded-full bg-white/[0.06] transition-opacity duration-700 ${syncing ? 'opacity-100' : 'opacity-0'}`}>
        <div className="h-full w-1/3 rounded-full bg-gradient-to-r from-transparent via-gold to-transparent animate-pulse" />
      </div>

      {/* ===== LEAD MODERATORS SPOTLIGHT (with Crown) ===== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 md:gap-6 max-w-4xl mx-auto items-stretch">
        {LEAD_MODS.map((leader, li) => {
          const p = resolve(leader);
          const fText = compact(p.followers);
          const role = leader.role || { ar: 'مشرف', en: 'MODERATOR' };
          return (
            <div key={leader.x} className="relative">
              <div
                className="absolute -inset-2 rounded-[32px] blur-2xl opacity-35 pointer-events-none"
                style={{ background: `radial-gradient(ellipse at center, rgba(${leader.theme.glow}, 0.4), transparent 70%)` }}
              />
              <div
                className="group relative h-full overflow-hidden rounded-[28px] p-[1.5px] transition-all duration-300 hover:-translate-y-1"
                style={{
                  background: `linear-gradient(135deg, ${leader.theme.accentSoft}, ${leader.theme.accent} 45%, rgba(220,38,38,0.65))`,
                  boxShadow: `0 24px 70px -20px rgba(${leader.theme.glow}, 0.45)`,
                  animationDelay: `${li * 90}ms`,
                }}
              >
                <div className="card-sheen relative h-full flex flex-col rounded-[26.5px] bg-wine-950 overflow-hidden">
                  {/* Banner */}
                  <div className="relative h-24 sm:h-32 overflow-hidden bg-wine-900">
                    {p.banner && (
                      <img
                        src={p.banner}
                        alt=""
                        className="w-full h-full object-cover opacity-70 group-hover:opacity-95 group-hover:scale-105 transition-all duration-700"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-wine-950 via-wine-950/45 to-transparent" />

                    {/* Rank Crown Pill */}
                    <span
                      className="absolute top-3 start-3 inline-flex items-center gap-1.5 text-[10px] font-black tracking-[0.14em] sm:tracking-[0.18em] px-2.5 sm:px-3 py-1.5 rounded-full text-wine-950 uppercase shadow-lg"
                      style={{ background: `linear-gradient(135deg, #FFFFFF, ${leader.theme.accent})` }}
                    >
                      <CrownSvg className="w-3.5 h-3.5 text-wine-950" />
                      {ar ? role.ar : role.en}
                    </span>

                    <a
                      href={`https://x.com/${leader.x}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`@${leader.x}`}
                      className="absolute top-3 end-3 inline-flex items-center justify-center w-9 h-9 rounded-full bg-black/65 backdrop-blur border border-white/20 text-white hover:bg-white hover:text-black transition-all"
                    >
                      <XIconSmall className="w-4 h-4" />
                    </a>
                  </div>

                  {/* Identity */}
                  <div className="relative px-5 sm:px-6 pb-5 -mt-9 sm:-mt-11 flex-1">
                    <div className="flex items-end gap-4">
                      <div className="relative w-[74px] h-[74px] sm:w-[88px] sm:h-[88px] shrink-0">
                        {/* Floating Crown above avatar */}
                        <span className="absolute -top-5 left-1/2 -translate-x-1/2 z-20 drop-shadow-[0_0_12px_rgba(255,255,255,0.85)] animate-float-soft">
                          <CrownSvg className="w-7 h-7" style={{ color: leader.theme.accentSoft }} />
                        </span>
                        <span className="absolute inset-0 block rounded-full p-[2.5px]" style={{ background: leader.theme.ring }}>
                          <img
                            src={p.avatar}
                            alt={p.name}
                            className="w-full h-full rounded-full object-cover bg-wine-950"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = leader.fallbackAvatar;
                            }}
                          />
                        </span>
                        <span
                          className="absolute bottom-0.5 end-0.5 w-4 h-4 rounded-full border-2 border-wine-950"
                          style={{ background: leader.theme.accent, boxShadow: `0 0 12px ${leader.theme.accent}` }}
                        />
                      </div>

                      <div className="min-w-0 flex-1 pb-1">
                        <h3 className="text-lg sm:text-xl font-black text-white truncate leading-tight" dir="auto">
                          {p.name}
                        </h3>
                        <p className="text-xs font-bold mt-0.5 truncate" style={{ color: leader.theme.accentSoft }} dir="ltr">
                          @{p.handle}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 mt-3.5">
                      {fText && (
                        <span className="text-[11px] font-black text-white/75 px-2.5 py-1.5 rounded-xl bg-white/[0.05] border border-white/10" dir="ltr">
                          {fText} <span className="text-white/40 font-bold">{ar ? 'متابع' : 'Followers'}</span>
                        </span>
                      )}
                      <a
                        href={`https://x.com/${leader.x}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ms-auto inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-white text-black text-xs font-black hover:brightness-90 active:scale-95 transition-all"
                      >
                        <XIconSmall className="w-3.5 h-3.5" />
                        {ar ? 'متابعة' : 'Follow'}
                      </a>
                    </div>

                    {p.bio && (
                      <p className="text-xs sm:text-[12.5px] text-white/60 font-medium leading-relaxed mt-3 line-clamp-2" dir="auto">
                        {p.bio}
                      </p>
                    )}
                  </div>

                  {/* Bottom accent bar */}
                  <span
                    className="absolute bottom-0 start-0 h-[2px] w-1/3 group-hover:w-full transition-all duration-500"
                    style={{ background: `linear-gradient(90deg, ${leader.theme.accentSoft}, ${leader.theme.accent})` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ===== REGULAR MODERATORS GRID (5 cards) ===== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 md:gap-4">
        {REGULAR_MODS.map((m, i) => {
          const p = resolve(m);
          const fText = compact(p.followers);
          return (
            <div
              key={m.x}
              className="group relative overflow-hidden rounded-[22px] bg-wine-900/90 border transition-all duration-300 hover:-translate-y-1.5 opacity-0 animate-fade-in-up"
              style={{
                borderColor: `rgba(${m.theme.glow}, 0.25)`,
                boxShadow: `0 18px 40px -22px rgba(${m.theme.glow}, 0.35)`,
                animationDelay: `${Math.min(i * 70, 350)}ms`,
              }}
            >
              {/* Top tailored accent glow */}
              <div
                className="absolute inset-0 pointer-events-none opacity-65 group-hover:opacity-100 transition-opacity duration-500"
                style={{ background: `radial-gradient(120% 70% at 50% 0%, rgba(${m.theme.glow}, 0.14), transparent 70%)` }}
              />

              {/* Banner */}
              <div className="relative h-20 overflow-hidden bg-wine-950">
                {p.banner ? (
                  <img
                    src={p.banner}
                    alt=""
                    loading="lazy"
                    className="w-full h-full object-cover opacity-65 group-hover:opacity-95 group-hover:scale-105 transition-all duration-700"
                  />
                ) : (
                  <div
                    className="w-full h-full opacity-55"
                    style={{
                      background: `linear-gradient(135deg, rgba(${m.theme.glow}, 0.32), rgba(5,5,7,0.95) 75%)`,
                    }}
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-wine-900 via-wine-900/40 to-transparent" />
                <span
                  className="absolute top-2 start-2 inline-flex items-center gap-1 text-[8px] font-black tracking-[0.16em] px-2 py-[3px] rounded-lg bg-black/60 backdrop-blur border uppercase"
                  style={{ borderColor: `rgba(${m.theme.glow}, 0.45)`, color: m.theme.accentSoft }}
                >
                  <ShieldIcon className="w-2.5 h-2.5" />
                  {ar ? 'مشرف' : 'MOD'}
                </span>
                <a
                  href={`https://x.com/${m.x}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`@${m.x}`}
                  className="absolute top-2 end-2 inline-flex items-center justify-center w-7 h-7 rounded-full bg-black/60 backdrop-blur border border-white/20 text-white/80 hover:bg-white hover:text-black transition-all"
                >
                  <XIconSmall className="w-3.5 h-3.5" />
                </a>
              </div>

              {/* Identity */}
              <div className="relative px-4 pb-4 -mt-7 flex flex-col">
                <div className="flex items-end gap-3">
                  <div className="relative w-14 h-14 shrink-0">
                    <span className="absolute inset-0 block rounded-full p-[2px]" style={{ background: m.theme.ring }}>
                      <img
                        src={p.avatar}
                        alt={p.name}
                        loading="lazy"
                        className="w-full h-full rounded-full object-cover bg-wine-950"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = m.fallbackAvatar;
                        }}
                      />
                    </span>
                    <span
                      className="absolute bottom-0 end-0 w-3.5 h-3.5 rounded-full border-2 border-wine-900"
                      style={{ background: m.theme.accent, boxShadow: `0 0 10px ${m.theme.accent}` }}
                    />
                  </div>
                  <div className="min-w-0 flex-1 pb-0.5">
                    <p className="text-[15px] font-black text-white truncate" dir="auto">
                      {p.name}
                    </p>
                    <p className="text-[11px] font-bold truncate" style={{ color: m.theme.accentSoft }} dir="ltr">
                      @{p.handle}
                    </p>
                  </div>
                </div>

                <p className="text-[11.5px] text-white/55 font-medium leading-relaxed mt-2.5 line-clamp-2 min-h-[34px]" dir="auto">
                  {p.bio || (ar ? 'طاقم إشراف Moscow' : 'Moscow Mod Team')}
                </p>

                <div className="flex items-center gap-2 mt-3 pt-2 border-t border-white/[0.06]">
                  {fText ? (
                    <span className="text-[11px] font-black text-white/75" dir="ltr">
                      {fText} <span className="font-bold text-white/35">{ar ? 'متابع' : 'Followers'}</span>
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold text-white/35 uppercase tracking-wider" dir="ltr">
                      X PROFILE
                    </span>
                  )}
                  <a
                    href={`https://x.com/${m.x}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ms-auto inline-flex items-center gap-1 h-8 px-3 rounded-xl bg-white text-black text-[11px] font-black hover:brightness-90 active:scale-95 transition-all"
                  >
                    <XIconSmall className="w-3 h-3" />
                    {ar ? 'تابع' : 'Follow'}
                  </a>
                </div>
              </div>

              {/* Tailored bottom accent bar */}
              <span
                className="absolute bottom-0 start-0 h-[2px] w-0 group-hover:w-full transition-all duration-500"
                style={{ background: `linear-gradient(90deg, ${m.theme.accentSoft}, ${m.theme.accent})` }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ModeratorsSection;
