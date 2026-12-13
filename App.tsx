import React, { useState, useEffect, useRef, useCallback, useMemo, Suspense, lazy } from 'react';
import { KickIcon, XIcon, TikTokIcon, WhatsAppIcon, DiscordIcon } from './components/Icons';
import { SocialLink, Language } from './types';
import { supabase } from './supabaseClient';
import { SponsorsSection, ClipsSection, ScheduleSection, FAQSection } from './components/PublicWidgets';
import type { MediaTarget } from './components/MediaModal';
import type { StreamDetail } from './components/LiveTheater';
import { kickFetch } from './utils/kickApi';
import { getAllSocialMediaStats, formatFollowerCount, readSocialCache, SOCIAL_TTL_MS, FALLBACK } from './utils/socialMediaApi';
import { fetchBotrixLeaderboard } from './utils/botrixApi';
import { getTipLeaderboard, type TipDonor, type TipInterval } from './utils/supportersApi';
import { asset } from './utils/asset';

// Heavy below-fold / on-demand chunks — split out of first paint
const StatsSection = lazy(() => import('./components/StatsSection').then(m => ({ default: m.StatsSection })));
const DiscordOpening = lazy(() => import('./components/DiscordOpening'));
const ModeratorsSection = lazy(() => import('./components/ModeratorsSection'));
const MediaModal = lazy(() => import('./components/MediaModal').then(m => ({ default: m.MediaModal })));
const LiveTheater = lazy(() => import('./components/LiveTheater').then(m => ({ default: m.LiveTheater })));

// --- Constants ---
const BRAND_LOGO = asset('/logo.jpg');
const SITE_BACKGROUND = asset('/bg-desktop.png');
const CHANNEL_SLUG = 'moscow';

const LINKS = {
  kick: 'https://kick.com/moscow',
  twitter: 'https://x.com/Moscw0',
  whatsapp: 'https://www.whatsapp.com/channel/0029VbDJGvYDDmFYM68AGk1M',
  tiktok: 'https://www.tiktok.com/@cmosccow',
  discord: 'https://discord.gg/moscoww',
  support: 'https://creators.sa/moscow',
};

const kickTime = (value?: string | null): number | null => {
  if (!value) return null;
  const iso = value.includes('T') ? value : `${value.replace(' ', 'T')}Z`;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
};

const readStreamCache = (slug: string): StreamDetail | null => {
  try {
    const raw = localStorage.getItem(`moscow_stream_${slug}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StreamDetail & { cachedAt?: number };
    if (!parsed?.cachedAt || Date.now() - parsed.cachedAt > 3 * 3600_000) return null;
    if (!parsed.title) return null;
    return parsed;
  } catch {
    return null;
  }
};

const TRANSLATIONS = {
  en: {
    status: 'LIVE NOW',
    statusOffline: 'OFFLINE',
    headerTitle: 'OFFICIAL STREAM HUB',
    bio: 'Fahad Al-Subaie (Moscow) — 21, from Kuwait. Content creator & Kick Arabic Partner streaming daily.',
    tags: ['Fahad Al-Subaie', 'Age 21', 'Kuwait', 'Kick Partner'],
    footer: '© 2026 Moscow (Fahad Al-Subaie). All Rights Reserved.',
    watchLive: 'Watch Live',
    joinWhatsapp: 'Join WhatsApp',
    subOnly: 'SUB ONLY',
    copied: 'Link copied!',
    lastSessionReport: 'Last session report',
    debriefTitle: 'Mission Debrief',
    debriefSub: 'Everything the last stream did, measured.',
    duration: 'Duration',
    highlights: 'Stream highlights',
    socialsTitle: 'Social Arena',
    socialsSub: 'One hub — all official Moscow platforms.',
    discordTitle: 'Discord Grand Opening',
    discordSub: 'Today is the official opening — grab the scissors, cut the ribbon, and join!',
    supportTitle: 'Support Arena',
    supportSub: 'Your support keeps the stream stronger every day.',
    modsTitle: 'Moderators',
    modsSub: 'The official moderation team leading and protecting the community.',
    hallTitle: 'HALL OF LEGENDS',
    hallSub: 'Live top supporters via Creators.sa',
    pollLive: 'LIVE POLL',
    theaterTitle: 'Live Theater',
    viewers: 'watching',
    statsTotal: 'Verified followers',
    statsHours: 'Watch hours',
    statsPlatforms: 'Platforms',
    shareTitle: 'Moscow Stream Hub',
    shareText: 'Check out Moscow live on Kick!',
  },
  ar: {
    status: 'بث مباشر الآن',
    statusOffline: 'غير متصل حالياً',
    headerTitle: 'مركز موسكو للبث المباشر',
    bio: 'فهد السبيعي (موسكو) — 21 سنة من الكويت. صانع محتوى وشريك كيك العربي، بثوث مباشرة وتفاعل يومي.',
    tags: ['فهد السبيعي', '21 سنة', 'الكويت', 'شريك كيك'],
    footer: '© 2026 Moscow · فهد السبيعي. جميع الحقوق محفوظة.',
    watchLive: 'شاهد البث',
    joinWhatsapp: 'قناة الواتساب',
    subOnly: 'للمشتركين فقط',
    copied: 'تم نسخ الرابط!',
    lastSessionReport: 'تقرير الجلسة الأخيرة',
    debriefTitle: 'خلاصة المهمة',
    debriefSub: 'كل ما قدّمه البث الأخير — بالأرقام.',
    duration: 'المدة',
    highlights: 'لقطات ممتعة من البث',
    socialsTitle: 'ساحة التواصل',
    socialsSub: 'جميع منصات موسكو الرسمية في مكان واحد.',
    discordTitle: 'افتتاح الدسكورد اليوم',
    discordSub: 'امسك المقص واقطع شريط الافتتاح الرسمي لسيرفر Moscow!',
    supportTitle: 'ساحة الدعم',
    supportSub: 'دعمكم هو الوقود الحقيقي لاستمرار البث وتطويره.',
    modsTitle: 'المشرفون',
    modsSub: 'فريق الإشراف الرسمي لإدارة الشات والمجتمع — يتحدث تلقائياً.',
    hallTitle: 'قاعة الأساطير',
    hallSub: 'أعلى الداعمين المباشرين عبر Creators.sa',
    pollLive: 'تصويت مباشر',
    theaterTitle: 'مسرح البث المباشر',
    viewers: 'مشاهد',
    statsTotal: 'إجمالي المتابعين',
    statsHours: 'ساعة مشاهدة',
    statsPlatforms: 'منصات رسمية',
    shareTitle: 'مركز بث Moscow',
    shareText: 'تابع بث موسكو (فهد السبيعي) المباشر على كيك!',
  },
};

// ================= DESIGN SYSTEM =================

const Reveal: React.FC<{ children: React.ReactNode; delay?: number; className?: string }> = ({ children, delay = 0, className = '' }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      el.classList.add('is-visible');
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            el.classList.add('is-visible');
            obs.disconnect();
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    <div ref={ref} className={`reveal ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
};

const ArenaBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const isMobile = window.matchMedia('(max-width: 767px)').matches;
    const MIN_DT = isMobile ? 66 : 33;
    const DPR = Math.min(window.devicePixelRatio || 1, isMobile ? 1 : 1.5);

    let raf = 0;
    let running = true;
    let scrolling = false;
    let scrollTimer = 0;
    let last = 0;
    let w = 0;
    let h = 0;

    type P = { x: number; y: number; r: number; vy: number; vx: number; a: number; scar: boolean };
    let parts: P[] = [];

    const makeSprite = (core: string, glow: string) => {
      const size = 64;
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const g = c.getContext('2d')!;
      const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      grd.addColorStop(0, core);
      grd.addColorStop(0.18, core);
      grd.addColorStop(0.42, glow);
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, size, size);
      return c;
    };
    const spriteSilver = makeSprite('rgba(248,250,252,0.95)', 'rgba(148,163,184,0.32)');
    const spriteScar = makeSprite('rgba(248,113,113,0.88)', 'rgba(220,38,38,0.28)');

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * DPR);
      canvas.height = Math.round(h * DPR);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      const n = Math.min(isMobile ? 18 : 48, Math.floor(w / (isMobile ? 36 : 32)));
      parts = Array.from({ length: n }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.8 + Math.random() * 2.2,
        vy: -(0.15 + Math.random() * 0.52),
        vx: (Math.random() - 0.5) * 0.24,
        a: 0.16 + Math.random() * 0.52,
        scar: Math.random() > 0.78,
      }));
    };

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (!running || scrolling) {
        last = now;
        return;
      }
      if (now - last < MIN_DT) return;
      last = now;

      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.y += p.vy;
        p.x += p.vx;
        if (p.y < -8) {
          p.y = h + 8;
          p.x = Math.random() * w;
        }
        if (p.x < -8) p.x = w + 8;
        if (p.x > w + 8) p.x = -8;

        const s = p.r * 10;
        ctx.globalAlpha = p.a;
        ctx.drawImage(p.scar ? spriteScar : spriteSilver, p.x - s / 2, p.y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
    };

    const onVisibility = () => {
      running = document.visibilityState === 'visible';
      last = 0;
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    const onScroll = () => {
      scrolling = true;
      window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(() => {
        scrolling = false;
        last = 0;
      }, 220);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(scrollTimer);
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-0 bg-[#050507] overflow-hidden" aria-hidden="true">
      <div className="absolute inset-0 responsive_bg opacity-95" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#050507]/40 via-[#0a0b10]/55 to-[#050507]/95 md:from-[#050507]/45 md:via-[#0a0b10]/58 md:to-[#050507]" />
      <div className="absolute inset-0 grid-lines opacity-75" />
      {/* Cool titanium & crimson scar ambient glows */}
      <div
        className="absolute -top-40 right-[-10%] w-[55vw] h-[55vw] max-w-[720px] max-h-[720px] rounded-full animate-aurora"
        style={{ background: 'radial-gradient(circle, rgba(226,232,240,0.12) 0%, rgba(148,163,184,0.05) 38%, transparent 68%)' }}
      />
      <div
        className="absolute top-[30%] left-[-12%] w-[42vw] h-[42vw] max-w-[560px] max-h-[560px] rounded-full animate-aurora"
        style={{ animationDelay: '-6s', background: 'radial-gradient(circle, rgba(220,38,38,0.14) 0%, rgba(127,29,29,0.06) 38%, transparent 68%)' }}
      />
      <div
        className="absolute bottom-[-20%] right-[20%] w-[36vw] h-[36vw] max-w-[480px] max-h-[480px] rounded-full animate-aurora"
        style={{ animationDelay: '-3s', background: 'radial-gradient(circle, rgba(248,250,252,0.08) 0%, rgba(148,163,184,0.03) 38%, transparent 68%)' }}
      />
      <canvas ref={canvasRef} className="absolute inset-0 opacity-85" />
      <div className="absolute inset-0 opacity-70 md:opacity-100 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,transparent_40%,rgba(5,5,7,0.72)_100%)]" />
    </div>
  );
};

const SectionHeading: React.FC<{ no: string; title: string; sub?: string; en?: string }> = ({ no, title, sub, en }) => (
  <div className="flex items-end gap-3 md:gap-4 mb-6 md:mb-9">
    <span className="font-gaming text-3xl sm:text-4xl md:text-6xl leading-[0.8] tracking-wide text-stroke-gold select-none shrink-0" dir="ltr">
      {no}
    </span>
    <div className="flex-1 min-w-0">
      <div className="flex items-center gap-2.5 flex-wrap">
        <h2 className="text-xl sm:text-2xl md:text-4xl font-black tracking-tight text-white">{title}</h2>
        {en && <span className="hidden sm:inline text-[10px] font-bold tracking-[0.3em] text-gold-deep/65 uppercase" dir="ltr">{en}</span>}
      </div>
      {sub && <p className="text-[13px] md:text-sm text-white/50 mt-1 font-medium">{sub}</p>}
      <div className="rule-gold mt-2.5 md:mt-3 w-full" />
    </div>
  </div>
);

const DeferredMount: React.FC<{ children: React.ReactNode; rootMargin?: string; minHeight?: number }> = ({
  children,
  rootMargin = '700px',
  minHeight = 220,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setShow(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShow(true);
          obs.disconnect();
        }
      },
      { rootMargin, threshold: 0 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [rootMargin]);
  return (
    <div ref={ref} className="h-full" style={show ? undefined : { minHeight }}>
      {show ? children : null}
    </div>
  );
};

type MarqueeCell =
  | { kind: 'txt'; label: string; highlight?: 'chrome' | 'scar' }
  | { kind: 'tag'; label: string }
  | { kind: 'char'; img: string; name: string; role: string; tone: 'iaa' | 'scar' | 'lspd' };

const Marquee: React.FC<{ lang: Language }> = ({ lang }) => {
  const ar = lang === 'ar';
  const cells: MarqueeCell[] = ar
    ? [
        { kind: 'txt', label: 'فهد السبيعي', highlight: 'chrome' },
        { kind: 'txt', label: 'موسكو · MOSCOW', highlight: 'scar' },
        { kind: 'txt', label: '21 سنة' },
        { kind: 'txt', label: 'الكويت' },
        { kind: 'txt', label: 'شريك كيك العربي' },
        { kind: 'tag', label: 'شخصيات قراند' },
        { kind: 'char', img: asset('/char-cole.jpg'), name: 'Cole Bumsted', role: 'عميل في العمليات السرية IAA', tone: 'iaa' },
        { kind: 'char', img: asset('/char-soprano.jpg'), name: 'Moscow Soprano', role: 'فرد في عصابة السكراب', tone: 'scar' },
        { kind: 'char', img: asset('/char-fahad.jpg'), name: 'Fahad AlSubaie', role: 'عسكري في LSPD', tone: 'lspd' },
      ]
    : [
        { kind: 'txt', label: 'FAHAD AL-SUBAIE', highlight: 'chrome' },
        { kind: 'txt', label: 'MOSCOW', highlight: 'scar' },
        { kind: 'txt', label: 'AGE 21' },
        { kind: 'txt', label: 'KUWAIT' },
        { kind: 'txt', label: 'KICK ARABIC PARTNER' },
        { kind: 'tag', label: 'GTA CHARACTERS' },
        { kind: 'char', img: asset('/char-cole.jpg'), name: 'Cole Bumsted', role: 'IAA Covert Operations', tone: 'iaa' },
        { kind: 'char', img: asset('/char-soprano.jpg'), name: 'Moscow Soprano', role: 'Scrab Gang Member', tone: 'scar' },
        { kind: 'char', img: asset('/char-fahad.jpg'), name: 'Fahad AlSubaie', role: 'LSPD Officer', tone: 'lspd' },
      ];
  const row = Array.from({ length: 4 }, () => cells).flat();
  return (
    <div className="hq-strip" dir={ar ? 'rtl' : 'ltr'} aria-hidden="true">
      <div className="hq-track">
        {row.map((c, i) => (
          <span key={i} className="hq-item">
            {c.kind === 'txt' && (
              <span className={c.highlight === 'chrome' ? 'hq-txt hq-txt-gold' : c.highlight === 'scar' ? 'hq-txt hq-txt-scar' : 'hq-txt'}>
                {c.label}
              </span>
            )}
            {c.kind === 'tag' && (
              <span className="hq-tag">
                <span className="hq-tag-line" />
                {c.label}
                <span className="hq-tag-line" />
              </span>
            )}
            {c.kind === 'char' && (
              <span className={`hq-char hq-char-${c.tone}`}>
                <img src={c.img} alt="" width={30} height={30} loading="eager" decoding="async" />
                <span className="hq-char-body">
                  <span className="hq-char-name">{c.name}</span>
                  <span className="hq-char-role">{c.role}</span>
                </span>
              </span>
            )}
            <span className="hq-dia" />
          </span>
        ))}
      </div>
    </div>
  );
};

const CountUp: React.FC<{ value: number; duration?: number }> = ({ value, duration = 1300 }) => {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setN(value);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      setN(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <span dir="ltr">{n.toLocaleString('en-US')}</span>;
};

const timeAgoLang = (date: string, lang: Language): string => {
  if (!date) return '---';
  const now = new Date();
  const pastD = new Date(date);
  if (isNaN(pastD.getTime())) return '---';
  const diff = Math.floor((now.getTime() - pastD.getTime()) / 1000);
  if (diff < 60) return lang === 'en' ? `${diff}s ago` : `منذ ${diff} ثانية`;
  if (diff < 3600) return lang === 'en' ? `${Math.floor(diff / 60)}m ago` : `منذ ${Math.floor(diff / 60)} دقيقة`;
  if (diff < 86400) return lang === 'en' ? `${Math.floor(diff / 3600)}h ago` : `منذ ${Math.floor(diff / 3600)} ساعة`;
  return lang === 'en' ? `${Math.floor(diff / 86400)}d ago` : `منذ ${Math.floor(diff / 86400)} يوم`;
};

const fmtDurMs = (val: number) => {
  const totalSeconds = Math.floor((Number(val) || 0) / 1000);
  return `${Math.floor(totalSeconds / 3600)}h ${Math.floor((totalSeconds % 3600) / 60)}m`;
};

const fmtClock = (ms: number) => {
  const s = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

const LiveClock: React.FC<{ since: number | null }> = ({ since }) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!since) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [since]);
  return <span dir="ltr">{since ? fmtClock(now - since) : '0:00:00'}</span>;
};

// --- Last Session Report (rendered only when Kick has VOD data) ---
const LastSessionReport: React.FC<{ lang: Language; data: any; clips: any[]; past?: any[] }> = ({
  lang,
  data,
  clips,
  past = [],
}) => {
  if (!data) return null;
  const timeAgo = (date: string) => timeAgoLang(date, lang);
  const formatDuration = fmtDurMs;
  const t = TRANSLATIONS[lang] as any;
  const thumbnail =
    data.thumbnail?.url ||
    data.thumbnail?.src ||
    (typeof data.thumbnail === 'string' ? data.thumbnail : '') ||
    data.responsive_url ||
    SITE_BACKGROUND;
  const views = Number(data.views ?? data.video?.views ?? 0);

  const sessionParts = (() => {
    const GAP = 20 * 60_000;
    const at = (v: any) => new Date(String(v?.start_time || v?.created_at || '').replace(' ', 'T')).getTime();
    const rows = [data, ...past].filter((v: any) => v && Number.isFinite(at(v))).sort((a: any, b: any) => at(a) - at(b));
    const chains: any[][] = [];
    let chainEnd = 0;
    for (const v of rows) {
      const st = at(v),
        en = st + (Number(v?.duration) || 0);
      if (!chains.length || Math.abs(st - chainEnd) > GAP) {
        chains.push([v]);
        chainEnd = en;
      } else {
        chains[chains.length - 1].push(v);
        chainEnd = Math.max(chainEnd, en);
      }
    }
    return chains.find((g) => g.includes(data)) || [data];
  })();
  const peakViewers = Math.max(0, ...sessionParts.map((v: any) => Number(v.viewer_count ?? 0)));
  const playedCats = (() => {
    const byName = new Map<string, { name: string; slug: string; img: string; ms: number }>();
    for (const v of sessionParts) {
      const cats = (v?.categories || []).filter(Boolean);
      if (!cats.length) continue;
      const share = (Number(v?.duration) || 0) / cats.length;
      for (const c of cats) {
        const name = c.name || c.category?.name || 'Just Chatting';
        const slug = c.slug || c.category?.slug || name.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, '');
        const img =
          c.banner?.url ||
          c.banner?.responsive ||
          c.category?.banner?.url ||
          c.category?.banner?.responsive ||
          c.responsive_url ||
          c.thumbnail?.url ||
          c.category?.thumbnail?.url ||
          `https://files.kick.com/categories/${slug}/fullsize.png`;
        const cur = byName.get(name);
        if (cur) cur.ms += share;
        else byName.set(name, { name, slug, img, ms: share });
      }
    }
    return [...byName.values()].sort((a, b) => b.ms - a.ms);
  })();
  const catTotalMs = playedCats.reduce((s, c) => s + c.ms, 0);
  const pct = lang === 'en' ? '%' : '٪';
  const durH = (Number(data.duration) || 0) / 3600000;
  const vph = durH > 0.05 ? Math.round(views / durH) : views;
  // الضغط على الفيديو ينقلك لصفحة التسجيل على كيك مباشرة (مو داخل الموقع)
  const playVod = (v: any) => (e: React.MouseEvent) => {
    e.preventDefault();
    const id = v?.video?.uuid || v?.uuid || v?.id;
    const slug = v?.slug || v?.video?.slug || id;
    if (!slug) return;
    window.open(`https://kick.com/moscow/videos/${slug}`, '_blank', 'noopener,noreferrer');
  };
  const isSubOnly = data.video?.status === 'subscriber_only' || data.video?.is_private === true;
  const fullDate = (() => {
    try {
      return new Date(data.created_at).toLocaleDateString(lang === 'ar' ? 'ar-SA-u-nu-latn' : 'en-US', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return '';
    }
  })();
  const sessions = [data, ...past].slice(0, 4);
  const maxV = Math.max(1, ...sessions.map((s: any) => Number(s.views ?? s.video?.views ?? 0)));
  const compact = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}K` : `${v}`);
  const catTags: string[] = [...new Set((data.categories || []).flatMap((c: any) => c.tags || []))].slice(0, 4) as string[];
  const L = {
    views: lang === 'en' ? 'VIEWS' : 'المشاهدات',
    peak: lang === 'en' ? 'PEAK' : 'الذروة',
    perHour: lang === 'en' ? 'VIEWS / HR' : 'مشاهدة / ساعة',
    pulse: lang === 'en' ? 'RECENT SESSIONS PULSE' : 'نبض الجلسات الأخيرة',
    watch: lang === 'en' ? 'WATCH VOD' : 'مشاهدة التسجيل',
    family: lang === 'en' ? 'FAMILY' : 'عائلي',
  };
  const stats = [
    {
      label: t.duration,
      value: <span dir="ltr">{formatDuration(data.duration)}</span>,
      hot: true,
      crown: false,
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      label: L.views,
      value: <CountUp value={views} />,
      hot: false,
      crown: false,
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
        </svg>
      ),
    },
    {
      label: L.perHour,
      value: <CountUp value={vph} />,
      hot: false,
      crown: false,
      icon: (
        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
        </svg>
      ),
    },
    {
      label: L.peak,
      value: <CountUp value={peakViewers} />,
      hot: true,
      crown: true,
      icon: (
        <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="currentColor">
          <path d="M3 7.5l4.2 3.4L12 4.6l4.8 6.3L21 7.5l-1.7 10.2H4.7L3 7.5zm1.9 11.9h14.2v1.7H4.9v-1.7z" />
        </svg>
      ),
    },
  ];
  return (
    <Reveal className="w-full">
      <div className="relative overflow-hidden rounded-[28px] md:rounded-[36px] border border-gold/20 bg-wine-950/92 shadow-[0_30px_80px_rgba(0,0,0,0.75)]">
        <img src={thumbnail} alt="" aria-hidden="true" className="hidden sm:block absolute inset-0 w-full h-full object-cover blur-3xl opacity-20 scale-110 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-b from-wine-950/75 via-wine-950/55 to-wine-950/92 pointer-events-none" />
        <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-l from-transparent via-gold to-transparent" />
        <div className="relative p-5 sm:p-8 md:p-10">
          <div className="flex flex-wrap items-center gap-3 mb-6 md:mb-8 animate-fade-in-up">
            <span className="w-2.5 h-2.5 rounded-full bg-gold shadow-[0_0_14px_#E2E8F0] animate-pulse shrink-0" />
            <span className="text-[11px] font-black tracking-[0.35em] text-gold/60 uppercase">{t.lastSessionReport}</span>
            <span className="ms-auto flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-black px-3 py-1.5 rounded-full bg-white/[0.06] border border-gold/20 text-white/75">
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                {fullDate} • {timeAgo(data.created_at)}
              </span>
              <span className={`text-[10px] font-black px-3 py-1.5 rounded-full border tracking-widest ${isSubOnly ? 'bg-gold/10 border-gold/40 text-gold-light' : 'bg-crimson/10 border-crimson/40 text-crimson-soft'}`}>
                {isSubOnly ? t.subOnly : 'PUBLIC'}
              </span>
            </span>
          </div>

          <div className="flex flex-col lg:flex-row gap-6 md:gap-8 items-start">
            <div className="[perspective:1200px] w-full lg:w-[380px] shrink-0 animate-fade-in-up" style={{ animationDelay: '80ms' }}>
              <button
                type="button"
                onClick={playVod(data)}
                className="group relative block w-full text-start aspect-video rounded-2xl overflow-hidden border border-gold/25 bg-wine-950 shadow-[0_24px_60px_-16px_rgba(226,232,240,0.22)] [transform:rotateY(-7deg)_rotateX(2deg)] hover:[transform:rotateY(0deg)_rotateX(0deg)] transition-transform duration-700"
              >
                <img src={thumbnail} alt="Last Session" loading="lazy" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-wine-950/90 via-black/15 to-transparent" />
                <span className="absolute top-3 start-3 text-[10px] font-black px-2.5 py-1 rounded-full bg-black/75 border border-gold/25 text-gold-light backdrop-blur">VOD</span>
                <span className="absolute inset-0 m-auto w-14 h-14 md:w-16 md:h-16 rounded-full bg-gold/20 backdrop-blur-md border border-gold/70 flex items-center justify-center transition-transform duration-300 group-hover:scale-110 shadow-[0_0_36px_rgba(226,232,240,0.45)]">
                  <svg className="w-6 h-6 text-white fill-current translate-x-[1px] rtl:-translate-x-[1px]" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </span>
                <span className="absolute bottom-3 end-3 text-[10px] font-black px-2.5 py-1 rounded-lg bg-black/75 border border-gold/25 text-white" dir="ltr">
                  {formatDuration(data.duration)}
                </span>
                <span className="absolute bottom-3 start-3 inline-flex items-center gap-1 text-[10px] font-black px-2.5 py-1 rounded-lg bg-black/75 border border-gold/25 text-white" dir="ltr">
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                  {compact(views)}
                </span>
              </button>
              <span
                onClick={playVod(data)}
                role="button"
                className="mt-3 w-full min-h-[48px] flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-white to-gold-deep text-wine-950 font-black text-sm cursor-pointer shadow-[0_12px_30px_-10px_rgba(226,232,240,0.45)] active:scale-[0.98] transition-transform"
              >
                {L.watch}
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </span>
            </div>

            <div className="flex-1 min-w-0 w-full">
              <div className="flex flex-wrap items-center gap-2 mb-3 animate-fade-in-up" style={{ animationDelay: '140ms' }}>
                <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-white/[0.07] border border-gold/20 text-white/75" dir="ltr">
                  {data.language || 'AR'}
                </span>
                <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-white/[0.07] border border-gold/20 text-white/75">
                  {data.is_mature ? '18+' : L.family}
                </span>
                {catTags.map((tag, i) => (
                  <span key={i} className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-gold/10 border border-gold/30 text-gold-light" dir="ltr">
                    #{tag}
                  </span>
                ))}
              </div>
              <h3 className="text-xl sm:text-2xl md:text-3xl font-black text-white leading-snug mb-5 animate-fade-in-up" style={{ animationDelay: '180ms' }}>
                {data.session_title || data.title}
              </h3>
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-3">
                {stats.map((s, i) => (
                  <div
                    key={i}
                    className={`card-sheen relative overflow-hidden rounded-2xl border px-4 py-4 text-center backdrop-blur-md animate-fade-in-up ${
                      s.crown ? 'border-gold/70' : s.hot ? 'bg-gold/[0.07] border-gold/30' : 'bg-white/[0.04] border-gold/15'
                    }`}
                    style={
                      s.crown
                        ? {
                            animationDelay: `${220 + i * 80}ms`,
                            background: 'linear-gradient(150deg, #FFFFFF 0%, #E2E8F0 52%, #94A3B8 100%)',
                            boxShadow: '0 16px 34px -14px rgba(226,232,240,0.6), inset 0 1px 0 rgba(255,255,255,0.8)',
                          }
                        : { animationDelay: `${220 + i * 80}ms` }
                    }
                  >
                    <span
                      className={`mx-auto w-8 h-8 rounded-xl flex items-center justify-center mb-2 ${
                        s.crown ? 'bg-wine-950/15 text-wine-950' : s.hot ? 'bg-gold/15 text-gold-light' : 'bg-white/[0.07] text-white/60'
                      }`}
                    >
                      {s.icon}
                    </span>
                    <p className={`text-lg sm:text-xl md:text-2xl font-black ${s.crown ? 'text-wine-950' : 'text-white'}`}>{s.value}</p>
                    <p className={`text-[9px] sm:text-[10px] font-bold uppercase tracking-widest mt-1 ${s.crown ? 'text-wine-950/75' : 'text-white/40'}`}>
                      {s.label}
                    </p>
                  </div>
                ))}
              </div>

              {sessions.length > 1 && (
                <div className="mt-6 animate-fade-in-up" style={{ animationDelay: '540ms' }}>
                  <p className="text-[10px] font-black tracking-[0.25em] text-gold/45 uppercase mb-3">{L.pulse}</p>
                  <div className="flex items-end gap-2 sm:gap-3 h-28 sm:h-32" dir="ltr">
                    {sessions.map((s: any, i: number) => {
                      const v = Number(s.views ?? s.video?.views ?? 0);
                      const h = Math.max(10, Math.round((v / maxV) * 100));
                      const cur = i === 0;
                      return (
                        <button type="button" key={s.id || i} onClick={playVod(s)} title={s.session_title || s.title} className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group/bar min-w-0">
                          <span className={`text-[10px] sm:text-[11px] font-black ${cur ? 'text-gold-light' : 'text-white/45'}`} dir="ltr">
                            {compact(v)}
                          </span>
                          <span
                            className="tier-bar w-full max-w-[90px] rounded-t-lg border-x border-t relative overflow-hidden"
                            style={{
                              height: `${h}%`,
                              animationDelay: `${i * 120}ms`,
                              background: cur
                                ? 'linear-gradient(to bottom, #F8FAFC, rgba(148,163,184,0.45) 60%, rgba(0,0,0,0.5))'
                                : 'linear-gradient(to bottom, rgba(226,232,240,0.28), rgba(255,255,255,0.05))',
                              borderColor: cur ? '#E2E8F088' : 'rgba(255,255,255,0.15)',
                              boxShadow: cur ? '0 0 22px -4px rgba(226,232,240,0.45)' : 'none',
                            }}
                          >
                            <span className="absolute top-0 inset-x-2 h-1 rounded-full bg-white/40 blur-[1px]" />
                          </span>
                          <span className={`w-full max-w-[90px] h-1.5 rounded-b bg-black/70 border-x border-b ${cur ? 'border-gold/50' : 'border-gold/15'}`} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {playedCats.length > 0 && (
                <div className="mt-6 animate-fade-in-up" style={{ animationDelay: '620ms' }}>
                  <div className="flex flex-wrap gap-2">
                    {playedCats.map((c) => (
                      <span
                        key={c.name}
                        title={c.name}
                        className="inline-flex items-center gap-2.5 bg-white/[0.05] border border-gold/15 rounded-full ps-1 pe-3.5 py-1 hover:border-gold/45 hover:bg-gold/[0.07] transition-colors"
                      >
                        <span className="w-8 h-8 rounded-full overflow-hidden bg-black border border-gold/20 block shrink-0">
                          <img
                            src={c.img}
                            alt={c.name}
                            loading="lazy"
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = BRAND_LOGO;
                            }}
                          />
                        </span>
                        <span className="flex flex-col leading-tight text-start">
                          <span className="text-[11px] font-bold text-white/80" dir="ltr">
                            {c.name}
                          </span>
                          <span className="text-[9.5px] font-black text-gold/75" dir="ltr">
                            {formatDuration(c.ms)} · {Math.round((c.ms / catTotalMs) * 100)}
                            {pct}
                          </span>
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {clips && clips.length > 0 && (
            <div className="mt-8 md:mt-10 pt-7 border-t border-gold/[0.12] animate-fade-in-up" style={{ animationDelay: '680ms' }}>
              <div className="flex items-center gap-2.5 mb-5">
                <span className="w-2 h-2 rounded-full bg-crimson shadow-[0_0_10px_#DC2626]" />
                <span className="text-[11px] font-black tracking-[0.25em] text-gold/65 uppercase">{t.highlights}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 md:gap-4">
                {clips.slice(0, 3).map((clip: any, i: number) => (
                  <button
                    type="button"
                    key={clip.id || i}
                    onClick={(e) => {
                      e.preventDefault();
                      if (!clip.id) return;
                      window.open(`https://kick.com/moscow?clip=${clip.id}`, '_blank', 'noopener,noreferrer');
                    }}
                    className="group relative block aspect-video rounded-xl md:rounded-2xl overflow-hidden border border-gold/15 bg-wine-950 text-start hover:border-gold/60 hover:-translate-y-1 transition-all duration-300"
                  >
                    <img
                      src={clip.thumbnail_url || clip.thumbnail?.url || SITE_BACKGROUND}
                      alt={clip.title}
                      loading="lazy"
                      className="w-full h-full object-cover opacity-75 group-hover:opacity-100 group-hover:scale-105 transition-all duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-wine-950/90 via-black/15 to-transparent" />
                    <span className="absolute top-1.5 start-1.5 w-5 h-5 md:w-6 md:h-6 rounded-lg bg-black/75 border border-gold/25 text-gold-light text-[9px] md:text-[10px] font-black flex items-center justify-center backdrop-blur" dir="ltr">
                      {i + 1}
                    </span>
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <span className="w-9 h-9 md:w-11 md:h-11 rounded-full bg-gold/25 backdrop-blur border border-gold/60 flex items-center justify-center">
                        <svg className="w-4 h-4 md:w-5 md:h-5 text-white fill-current" viewBox="0 0 24 24">
                          <path d="M8 5v14l11-7z" />
                        </svg>
                      </span>
                    </div>
                    <div className="absolute bottom-0 inset-x-0 p-2 md:p-3">
                      <p className="text-[8px] md:text-[11px] font-bold text-white truncate">{clip.title}</p>
                      <p className="text-[7px] md:text-[10px] text-gold/55 font-medium" dir="ltr">
                        {clip.view_count || 0} {lang === 'en' ? 'views' : 'مشاهدة'}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </Reveal>
  );
};

// --- Social Bento Cards ---
const BRAND_GRADIENTS: Record<string, string> = {
  KICK: 'linear-gradient(135deg, rgba(83,252,24,0.12), rgba(21,24,34,0.65) 55%, transparent)',
  TikTok: 'linear-gradient(135deg, rgba(254,44,85,0.15), rgba(21,24,34,0.6) 58%, transparent)',
  X: 'linear-gradient(135deg, rgba(248,250,252,0.12), rgba(15,17,24,0.65) 60%, transparent)',
  WhatsApp: 'linear-gradient(135deg, rgba(37,211,102,0.13), rgba(21,24,34,0.6) 58%, transparent)',
  Discord: 'linear-gradient(135deg, rgba(88,101,242,0.16), rgba(21,24,34,0.6) 58%, transparent)',
};

const SocialCard: React.FC<{
  social: SocialLink;
  index: number;
  featured?: boolean;
  live?: boolean;
  lang: Language;
  status?: string;
  stats?: { label: string; value: React.ReactNode }[];
}> = ({ social, index, featured = false, live = false, lang, status, stats = [] }) => {
  const [hover, setHover] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [pressed, setPressed] = useState(false);
  const brand = social.hex || '#E2E8F0';
  const brightTextBlack = social.name === 'KICK' || social.name === 'X' || social.name === 'WhatsApp';

  const go = (e: React.MouseEvent) => {
    e.preventDefault();
    if (launching) return;
    setLaunching(true);
    window.setTimeout(() => {
      window.open(social.url, '_blank', 'noopener,noreferrer');
      window.setTimeout(() => setLaunching(false), 300);
    }, 320);
  };

  const active = hover || launching;
  const card = (
    <div
      className={`card-sheen relative h-full rounded-[22px] border bg-wine-900/92 overflow-hidden transition-all duration-300 group-hover:-translate-y-1 group-active:translate-y-0 group-active:scale-[0.985] ${
        featured ? 'flex flex-col' : ''
      } ${launching ? 'glitch-active' : ''} ${pressed ? 'scale-[0.985]' : ''}`}
      style={{
        borderColor: launching ? brand : active ? `${brand}99` : 'rgba(226,232,240,0.12)',
        boxShadow: active
          ? `0 18px 44px -16px ${brand}55, inset 0 1px 0 rgba(248,250,252,0.1)`
          : '0 10px 28px rgba(0,0,0,0.6), inset 0 1px 0 rgba(248,250,252,0.05)',
      }}
    >
      <div
        className="absolute inset-0 pointer-events-none transition-opacity duration-500"
        style={{ background: BRAND_GRADIENTS[social.name] || `linear-gradient(135deg, ${brand}1f, transparent 60%)`, opacity: active ? 1 : 0.78 }}
      />
      <div
        className="absolute -end-3 -bottom-5 opacity-[0.06] group-hover:opacity-[0.12] transition-opacity duration-500 pointer-events-none scale-[2.6] origin-bottom"
        style={{ color: brand }}
      >
        {social.icon}
      </div>
      <span
        className="absolute top-0 start-6 end-6 h-[2px] rounded-full transition-all duration-500"
        style={{
          background: `linear-gradient(90deg, transparent, ${brand}, transparent)`,
          opacity: active ? 1 : 0.35,
          boxShadow: active ? `0 0 16px ${brand}` : 'none',
        }}
      />
      {launching && (
        <span className="absolute bottom-0 start-0 h-1 animate-charge z-30" style={{ width: '100%', backgroundColor: brand, boxShadow: `0 0 12px ${brand}` }} />
      )}

      <div className={`relative p-3 sm:p-4 lg:p-5 flex items-center gap-3 sm:gap-4 ${featured ? 'min-h-[104px]' : 'min-h-[92px]'}`}>
        <div
          className={`${
            featured ? 'w-[54px] h-[54px] sm:w-[64px] sm:h-[64px]' : 'w-[48px] h-[48px] sm:w-[56px] sm:h-[56px]'
          } rounded-[16px] sm:rounded-[18px] flex items-center justify-center shrink-0 transition-all duration-300 group-hover:scale-[1.06] group-hover:-rotate-3 [&_svg]:w-[58%] [&_svg]:h-[58%]`}
          style={{
            color: active && brightTextBlack ? '#050507' : brand,
            background: active && brightTextBlack ? brand : `linear-gradient(160deg, ${brand}28, rgba(255,255,255,0.03))`,
            border: `1.5px solid ${active ? brand : 'rgba(226,232,240,0.14)'}`,
            boxShadow: active ? `0 0 24px ${brand}55, inset 0 1px 0 rgba(255,255,255,0.25)` : `inset 0 1px 0 rgba(255,255,255,0.08)`,
          }}
        >
          {launching ? (
            <svg className="w-6 h-6 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-80" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          ) : (
            social.icon
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className="text-[9px] sm:text-[10px] font-black uppercase tracking-[0.14em] sm:tracking-[0.2em]"
              style={{ color: active ? brand : 'rgba(248,250,252,0.52)' }}
            >
              {launching ? 'LAUNCHING…' : social.name}
            </span>
            {featured && (
              <span className="inline-flex items-center gap-1 text-[9px] font-black px-2 py-[3px] rounded-full bg-crimson/15 border border-crimson/45 text-crimson-soft tracking-[0.14em]">
                <span className="w-1.5 h-1.5 rounded-full bg-crimson animate-pulse" />
                MAIN STAGE
              </span>
            )}
          </div>
          <p className={`font-black text-white truncate leading-tight mt-0.5 ${featured ? 'text-[19px] sm:text-[23px] lg:text-2xl' : 'text-[15px] sm:text-[17px]'}`} dir="ltr">
            {social.username}
          </p>
          <div className="flex items-center gap-2 mt-1 min-w-0">
            {!featured && social.followerCount && (
              <span className="inline-flex items-center gap-1 shrink-0 text-[11px] font-black text-gold-light" dir="ltr">
                <svg className="w-3 h-3 text-white/45" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" />
                </svg>
                {social.followerCount}
              </span>
            )}
            {social.specialDetail && <span className="text-[11px] text-white/45 font-medium truncate">{social.specialDetail}</span>}
          </div>
        </div>

        <span
          className={`shrink-0 flex items-center justify-center rounded-full font-black transition-all duration-300 ${
            featured ? 'w-10 h-10 sm:w-12 sm:h-12' : 'w-9 h-9 sm:w-10 sm:h-10'
          }`}
          style={{
            background: active ? brand : 'rgba(255,255,255,0.06)',
            color: active ? (brightTextBlack ? '#050507' : '#fff') : '#fff',
            border: `1.5px solid ${active ? brand : 'rgba(226,232,240,0.16)'}`,
            boxShadow: active ? `0 0 20px ${brand}55` : 'none',
          }}
        >
          <svg className="w-4 h-4 sm:w-5 sm:h-5 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M17 8l4 4m0 0l-4 4m4-4H3" />
          </svg>
        </span>
      </div>

      {featured && (status || stats.length > 0) && (
        <div className="relative px-3 sm:px-4 lg:px-5">
          <div className="h-px bg-gradient-to-l from-transparent via-gold/30 to-transparent" />
          {status && (
            <div className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2">
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${live ? 'bg-crimson animate-pulse shadow-[0_0_8px_rgba(220,38,38,0.9)]' : 'bg-gold-deep/70'}`} />
              <span className="text-[11px] font-black text-white/75 truncate">{status}</span>
            </div>
          )}
          {stats.length > 0 && (
            <div className={`mt-2.5 grid gap-1.5 ${stats.length >= 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
              {stats.map((s) => (
                <div key={s.label} className="min-w-0 rounded-xl border border-white/[0.08] bg-gradient-to-b from-white/[0.05] to-transparent px-1.5 py-2.5 text-center">
                  <p className="font-gaming text-[15px] sm:text-[18px] leading-none text-gold-light truncate" dir="ltr">
                    {s.value}
                  </p>
                  <p className="mt-1.5 text-[9.5px] font-bold text-white/45 leading-tight truncate">{s.label}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {featured && (
        <div className="relative mt-auto pt-3 px-3 sm:px-4 lg:px-5 pb-3.5 sm:pb-4 lg:pb-5">
          <div className="flex items-center justify-center gap-2 rounded-2xl px-4 py-3 bg-gradient-to-b from-white to-gold-deep text-wine-950 font-black text-[13px] sm:text-[15px] shadow-[0_10px_28px_-10px_rgba(226,232,240,0.45)] transition-transform duration-300 group-hover:scale-[1.02]">
            <span className={`w-2 h-2 rounded-full shrink-0 ${live ? 'bg-crimson animate-pulse shadow-[0_0_8px_rgba(220,38,38,0.9)]' : 'bg-wine-950/50'}`} />
            {live ? (lang === 'ar' ? 'الآن مباشر — ادخل البث' : 'LIVE NOW — JOIN IN') : lang === 'ar' ? 'ادخل القناة' : 'OPEN CHANNEL'}
          </div>
        </div>
      )}

      <span className="absolute bottom-0 start-0 h-[2px] transition-all duration-500" style={{ width: active ? '100%' : '0%', background: brand, boxShadow: `0 0 10px ${brand}` }} />
    </div>
  );

  return (
    <a
      href={social.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={go}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => {
        setHover(false);
        setPressed(false);
      }}
      onTouchStart={() => setPressed(true)}
      onTouchEnd={() => setPressed(false)}
      style={{ animationDelay: `${Math.min(index * 60, 400)}ms` }}
      className={`group relative block h-full animate-fade-in-up select-none rounded-[22px] ${launching ? 'z-40' : ''}`}
      title={`${social.name} - Moscow Official`}
      aria-label={lang === 'ar' ? `تابع موسكو على ${social.name}` : `Visit Moscow on ${social.name}`}
    >
      {featured ? (
        <div className="h-full rounded-[24px] p-[1.5px] bg-gradient-to-br from-white/75 via-gold-deep/40 to-crimson/70 shadow-[0_0_35px_rgba(226,232,240,0.12)]">
          <div className="h-full rounded-[22.5px] bg-wine-950">{card}</div>
        </div>
      ) : (
        <>
          <div
            className="absolute -inset-0.5 rounded-[24px] opacity-0 group-hover:opacity-100 group-active:opacity-60 transition-opacity duration-500 blur-xl pointer-events-none"
            style={{ background: `linear-gradient(135deg, ${brand}33, transparent 65%)` }}
          />
          {card}
        </>
      )}
    </a>
  );
};

// ============ SUPPORTERS — Creators.sa unified support gate + live leaderboard ============
type Supporter = { id: number; name: string; amount: number; currency: string; message?: string; source: string; created_at: string };

const rankRing = (rank: number): string => {
  if (rank === 1) return 'conic-gradient(from 200deg, #FFFFFF, #94A3B8, #F8FAFC, #DC2626, #FFFFFF)';
  if (rank === 2) return 'conic-gradient(from 200deg, #E2E8F0, #64748B, #FFFFFF, #64748B, #E2E8F0)';
  if (rank === 3) return 'conic-gradient(from 200deg, #F87171, #7F1D1D, #FCA5A5, #7F1D1D, #F87171)';
  return 'conic-gradient(from 200deg, #94A3B8, #1E2330, rgba(226,232,240,0.35), #1E2330, #94A3B8)';
};

const RankAvatar: React.FC<{ name: string; rank: number; size: string }> = ({ name, rank, size }) => {
  const initial = (name || '?').trim().charAt(0).toUpperCase();
  return (
    <span className={`relative ${size} rounded-full p-[2.5px] shrink-0 block`} style={{ background: rankRing(rank) }}>
      <span className="w-full h-full rounded-full bg-wine-950 flex items-center justify-center font-black text-white">{initial}</span>
    </span>
  );
};

const RankBadge: React.FC<{ rank: number; big?: boolean }> = ({ rank, big = false }) => (
  <span
    className={`${big ? 'w-12 h-12 text-xl' : 'w-9 h-9 text-base sm:w-11 sm:h-11 sm:text-lg'} rounded-xl font-gaming shrink-0 flex items-center justify-center text-wine-950`}
    dir="ltr"
    style={{
      background: 'linear-gradient(150deg, #FFFFFF 0%, #E2E8F0 45%, #94A3B8 100%)',
      textShadow: '0 1px 0 rgba(255,255,255,0.45)',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.7), inset 0 -3px 0 rgba(0,0,0,0.35), 0 6px 16px -6px rgba(226,232,240,0.45)',
    }}
  >
    {rank}
  </span>
);

const SupportArena: React.FC<{ lang: Language; supporters: Supporter[] }> = ({ lang, supporters }) => {
  const t = TRANSLATIONS[lang] as any;
  const [tab, setTab] = useState<TipInterval>('all');
  const [board, setBoard] = useState<TipDonor[] | null>(null);
  const [hoverGate, setHoverGate] = useState(false);

  useEffect(() => {
    let dead = false;
    setBoard(null);
    getTipLeaderboard('creators', tab)
      .then((list) => {
        if (dead) return;
        if (list.length) setBoard(list);
        else setBoard(supporters.slice(0, 10).map((s, i) => ({ name: s.name, rank: i + 1 })));
      })
      .catch(() => {
        if (!dead) setBoard([]);
      });
    return () => {
      dead = true;
    };
  }, [tab, supporters]);

  const top3 = (board || []).slice(0, 3);
  const rows = (board || []).slice(3);
  const podiumOrder = top3.length >= 3 ? [top3[1], top3[0], top3[2]] : top3;
  const stepH = ['h-[74px] sm:h-[92px]', 'h-[104px] sm:h-[128px]', 'h-[58px] sm:h-[72px]'];
  const tabs: { id: TipInterval; ar: string; en: string }[] = [
    { id: 'week', ar: 'أسبوعي', en: 'WEEKLY' },
    { id: 'month', ar: 'شهري', en: 'MONTHLY' },
    { id: 'all', ar: 'الكل', en: 'ALL TIME' },
  ];

  return (
    <div className="w-full space-y-6 md:space-y-8">
      {/* Dedicated Creators.sa support gate */}
      <div className="relative">
        <div
          className="absolute -top-8 right-10 w-64 h-64 rounded-full animate-aurora pointer-events-none"
          aria-hidden="true"
          style={{ background: 'radial-gradient(circle, rgba(226,232,240,0.12) 0%, transparent 68%)' }}
        />
        <div
          className="absolute -bottom-8 left-10 w-72 h-72 rounded-full animate-aurora pointer-events-none"
          aria-hidden="true"
          style={{ animationDelay: '-7s', background: 'radial-gradient(circle, rgba(220,38,38,0.16) 0%, transparent 68%)' }}
        />

        <a
          href={LINKS.support}
          target="_blank"
          rel="noopener noreferrer"
          onMouseEnter={() => setHoverGate(true)}
          onMouseLeave={() => setHoverGate(false)}
          className="group relative block rounded-[28px] p-[1.5px] transition-transform duration-300 hover:scale-[1.008]"
          style={{ background: 'linear-gradient(135deg, rgba(248,250,252,0.65), rgba(148,163,184,0.2) 45%, rgba(220,38,38,0.65))' }}
          aria-label="Support Moscow on Creators.sa"
        >
          <div className="card-sheen relative rounded-[26.5px] bg-gradient-to-br from-wine-900 via-wine-950 to-black overflow-hidden">
            <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(125deg, rgba(248,250,252,0.06), rgba(220,38,38,0.08) 65%, transparent)' }} />
            <div className="absolute top-0 inset-x-12 h-[2px] rounded-full bg-gradient-to-r from-transparent via-white/80 to-crimson/70" />

            <div className="relative p-5 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="flex items-center gap-4 sm:gap-5 w-full md:w-auto">
                <div
                  className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-[20px] shrink-0 overflow-hidden border border-gold/30 bg-[#0d101b] flex items-center justify-center transition-transform duration-500 group-hover:scale-105 group-hover:-rotate-3"
                  style={{ boxShadow: hoverGate ? '0 0 36px rgba(226,232,240,0.35)' : '0 12px 28px -10px rgba(0,0,0,0.9)' }}
                >
                  <img src={asset('/creators-mark.png')} alt="Creators.sa" className="w-full h-full object-cover" loading="lazy" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-black tracking-[0.28em] uppercase text-gold-deep">CREATORS.SA · OFFICIAL TIP</span>
                    <span className="inline-flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded-full bg-crimson/15 border border-crimson/40 text-crimson-soft">
                      <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      </svg>
                      {lang === 'en' ? 'SECURE' : 'آمن'}
                    </span>
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight mt-1" dir="ltr">
                    creators.sa/moscow
                  </h3>
                  <p className="text-xs sm:text-sm text-white/50 font-medium mt-1">
                    {lang === 'en' ? 'Send direct support and appear live in the Hall of Legends' : 'ادعم موسكو مباشرة ليظهر اسمك في قاعة الأساطير'}
                  </p>
                </div>
              </div>

              <span
                className="w-full md:w-auto shrink-0 min-h-[52px] px-8 inline-flex items-center justify-center gap-2.5 rounded-2xl font-black text-sm text-wine-950 transition-all duration-300 group-hover:brightness-110"
                style={{
                  background: 'linear-gradient(135deg, #FFFFFF 0%, #E2E8F0 65%, #94A3B8 100%)',
                  boxShadow: hoverGate ? '0 0 32px rgba(226,232,240,0.55)' : '0 10px 24px -10px rgba(226,232,240,0.4)',
                }}
              >
                {lang === 'en' ? 'Support via Creators' : 'ادعم البث الآن'}
                <svg className={`w-4 h-4 ${lang === 'ar' ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
              </span>
            </div>
          </div>
        </a>
      </div>

      {/* Hall of Legends — live Creators.sa leaderboard */}
      <div className="rounded-[26px] border border-gold/15 bg-wine-950/95 overflow-hidden">
        <div className="h-[2px] bg-gradient-to-l from-white via-gold-deep to-crimson" />
        <div className="p-5 sm:p-7">
          <div className="text-center mb-5">
            <p className={`text-3xl sm:text-4xl leading-tight gold-foil ${lang === 'en' ? 'font-gaming tracking-wide' : 'font-heading font-black'}`} dir={lang === 'en' ? 'ltr' : 'rtl'}>
              {lang === 'en' ? 'HALL OF LEGENDS' : t.hallTitle}
            </p>
            <p className="text-xs sm:text-sm font-bold text-gold-deep mt-1.5">{t.hallSub}</p>
          </div>

          <div className="flex justify-center mb-6">
            <div className="inline-flex rounded-2xl border border-gold/15 bg-black/60 p-1 gap-1" role="tablist" aria-label="Leaderboard interval">
              {tabs.map((tb) => {
                const on = tab === tb.id;
                return (
                  <button
                    key={tb.id}
                    role="tab"
                    aria-selected={on}
                    onClick={() => setTab(tb.id)}
                    className={`px-5 sm:px-7 py-2.5 rounded-xl text-xs sm:text-sm font-black transition-all duration-300 active:scale-95 ${
                      on ? 'text-wine-950' : 'text-white/55 hover:text-white'
                    }`}
                    style={
                      on
                        ? {
                            background: 'linear-gradient(150deg, #FFFFFF, #E2E8F0 55%, #94A3B8)',
                            boxShadow: '0 6px 20px -6px rgba(226,232,240,0.65)',
                          }
                        : undefined
                    }
                  >
                    {lang === 'en' ? tb.en : tb.ar}
                  </button>
                );
              })}
            </div>
          </div>

          {board === null ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3" aria-hidden="true">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 rounded-2xl border border-gold/[0.12] bg-white/[0.02] p-3 animate-pulse">
                  <span className="w-11 h-11 rounded-xl bg-gradient-to-l from-gold/25 via-gold/10 to-crimson/20" />
                  <span className="h-4 rounded-lg bg-white/10 flex-1" />
                </div>
              ))}
            </div>
          ) : board.length > 0 ? (
            <div key={tab}>
              <div className="flex items-end justify-center gap-2 sm:gap-5 [perspective:800px] mb-6" dir="ltr">
                {podiumOrder.map((d, i) => {
                  const rank = podiumOrder.length === 1 ? 1 : i === 1 ? 1 : i === 0 ? 2 : 3;
                  const heightClass = podiumOrder.length === 1 ? stepH[1] : stepH[i];
                  return (
                    <div key={`${tab}-${d.rank}-${d.name}`} className="flex flex-col items-center w-[30%] max-w-[190px] animate-fade-in-up" style={{ animationDelay: `${i * 90}ms` }}>
                      <RankAvatar name={d.name} rank={d.rank} size={rank === 1 ? 'w-14 h-14 sm:w-16 sm:h-16' : 'w-11 h-11 sm:w-14 sm:h-14'} />
                      <p className="text-white font-black text-xs sm:text-sm truncate max-w-full mt-2" dir="auto">
                        {d.name}
                      </p>
                      <div
                        className={`${heightClass} w-full mt-2 rounded-t-xl border-x border-t border-gold/20 relative overflow-hidden [transform:rotateX(8deg)] origin-bottom`}
                        style={{
                          background:
                            rank === 1
                              ? 'linear-gradient(to bottom, rgba(248,250,252,0.34), rgba(148,163,184,0.14) 60%, rgba(0,0,0,0.5))'
                              : 'linear-gradient(to bottom, rgba(220,38,38,0.22), rgba(148,163,184,0.12) 60%, rgba(0,0,0,0.5))',
                        }}
                      >
                        <div className="absolute inset-0 bg-gradient-to-b from-white/[0.08] to-transparent" />
                        <span className="absolute inset-0 flex items-start justify-center pt-2 font-gaming text-2xl sm:text-3xl text-white/45" dir="ltr">
                          {d.rank}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {rows.length > 0 && (
                <div className="grid grid-cols-2 gap-2 sm:gap-3">
                  {rows.map((d, i) => (
                    <div
                      key={`${tab}-${d.rank}-${d.name}`}
                      className="group flex items-center gap-2 sm:gap-3 rounded-2xl border border-gold/[0.14] bg-white/[0.03] p-2.5 sm:p-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-gold/50 hover:shadow-[0_14px_36px_-12px_rgba(226,232,240,0.22)] animate-fade-in-up"
                      style={{ animationDelay: `${Math.min(i * 60, 420)}ms` }}
                    >
                      <RankBadge rank={d.rank} />
                      <p className="flex-1 min-w-0 text-xs sm:text-[15px] font-black text-white truncate" dir="auto">
                        {d.name}
                      </p>
                      <span className="hidden sm:block text-[9px] font-black tracking-[0.2em] text-gold-deep/65 uppercase shrink-0" dir="ltr">
                        RANK #{d.rank}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-gold/25 bg-white/[0.02] p-6 sm:p-8 text-center">
              <div className="mx-auto w-16 h-16 rounded-[20px] bg-gradient-to-b from-gold/20 to-crimson/10 border border-gold/30 flex items-center justify-center">
                <svg className="w-8 h-8 text-gold-light" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 21h8m-4-4v4M7 4h10v5a5 5 0 01-10 0V4zm0 0H4v2a3 3 0 003 3m10-5h3v2a3 3 0 01-3 3" />
                </svg>
              </div>
              <p className="text-white font-black mt-4">{lang === 'en' ? 'Be the first legend' : 'كن أول أسطورة تدعم البث'}</p>
              <p className="text-white/40 text-xs font-medium mt-1">{lang === 'en' ? 'Your name will shine here' : 'اسمك سيُخلد هنا في الصدارة'}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default function App() {
  const [isHoveringProfile, setIsHoveringProfile] = useState(false);
  const [lang, setLang] = useState<Language>('ar');
  const [branding] = useState({ profileImage: BRAND_LOGO, bannerImage: SITE_BACKGROUND });

  const [socialStats, setSocialStats] = useState<Record<string, string>>({
    KICK: formatFollowerCount(FALLBACK.kick!),
    X: formatFollowerCount(FALLBACK.twitter!),
    Discord: formatFollowerCount(FALLBACK.discord!),
  });
  const [socialRaw, setSocialRaw] = useState<Record<string, number>>({
    kick: FALLBACK.kick!,
    twitter: FALLBACK.twitter!,
    discord: FALLBACK.discord!,
  });
  const [clanHours, setClanHours] = useState(0);

  const [socials, setSocials] = useState<SocialLink[]>([]);
  const [lastSession, setLastSession] = useState<any>(null);
  const [pastSessions, setPastSessions] = useState<any[]>([]);
  const [clips, setClips] = useState<any[]>([]);
  const [supporters, setSupporters] = useState<any[]>([]);

  const [activePoll, setActivePoll] = useState<any>(null);
  const [media, setMedia] = useState<MediaTarget | null>(null);

  const [sponsors, setSponsors] = useState<any[]>([]);
  const [clipsList, setClipsList] = useState<any[]>([]);
  const [schedule, setSchedule] = useState<any[]>([]);
  const [isScheduleActive, setIsScheduleActive] = useState(true);
  const [faqs, setFaqs] = useState<any[]>([]);
  const [isFaqActive, setIsFaqActive] = useState(true);

  const fetchPublicData = async () => {
    try {
      const [sponRes, clpRes, schRes, fqRes, schToggleRes, faqToggleRes, seoRes] = await Promise.all([
        supabase.from('sponsors').select('*').order('id', { ascending: false }),
        supabase.from('highlight_clips').select('*').order('id', { ascending: false }),
        supabase.from('schedule').select('*').order('id', { ascending: true }),
        supabase.from('faqs').select('*').order('id', { ascending: false }),
        supabase.from('announcements').select('*').eq('id', 2).single(),
        supabase.from('announcements').select('*').eq('id', 3).single(),
        supabase.from('seo_settings').select('*').eq('id', 1).single(),
      ]);

      setSponsors(sponRes.data || []);
      setClipsList(clpRes.data || []);
      setSchedule(schRes.data || []);
      setFaqs(fqRes.data || []);

      const schToggle = schToggleRes.data;
      if (schToggle) setIsScheduleActive(schToggle.is_active === true || schToggle.is_active === 'true');
      else setIsScheduleActive(true);
      const faqToggle = faqToggleRes.data;
      if (faqToggle) setIsFaqActive(faqToggle.is_active === true || faqToggle.is_active === 'true');
      else setIsFaqActive(true);

      const seo = seoRes.data;
      if (seo) {
        document.title = seo.title || 'Moscow | موسكو';
      }
    } catch (e) {
      console.error('Public Data Fetch Exception:', e);
    }
  };

  useEffect(() => {
    fetchPublicData();
    const fetchLive = async () => {
      const pollRes = await supabase.from('polls').select('*').eq('is_active', true).order('id', { ascending: false }).limit(1).single();
      setActivePoll(pollRes.data || null);
    };
    fetchLive();
    let interval: ReturnType<typeof setInterval> | null = null;
    const startLive = () => {
      if (!interval) interval = setInterval(fetchLive, 30000);
    };
    const stopLive = () => {
      if (interval) {
        clearInterval(interval);
        interval = null;
      }
    };
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        fetchLive();
        startLive();
      } else stopLive();
    };
    startLive();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      stopLive();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const { data, error } = await supabase.from('donations').select('*').eq('is_visible', true).order('amount', { ascending: false }).limit(24);
        if (!error && data) setSupporters(data);
      } catch {
        /* optional */
      }
    })();
  }, []);

  // Live social counters
  useEffect(() => {
    const apply = (stats: { kick?: number; tiktok?: number; twitter?: number; discord?: number }) => {
      setSocialStats((prev) => ({
        ...prev,
        ...(stats.kick ? { KICK: formatFollowerCount(stats.kick) } : {}),
        ...(stats.tiktok ? { TikTok: formatFollowerCount(stats.tiktok) } : {}),
        ...(stats.twitter ? { X: formatFollowerCount(stats.twitter) } : {}),
        ...(stats.discord ? { Discord: formatFollowerCount(stats.discord) } : {}),
      }));
      setSocialRaw((prev) => {
        const next = { ...prev };
        for (const [platform, value] of Object.entries(stats)) {
          if (typeof value === 'number' && value > 0) next[platform] = value;
        }
        return next;
      });
    };
    const cached = readSocialCache();
    if (cached) apply(cached);
    let dead = false;
    const refreshSocials = () => {
      getAllSocialMediaStats()
        .then((stats) => {
          if (!dead) apply(stats);
        })
        .catch(() => {});
    };
    refreshSocials();
    let socialInterval: ReturnType<typeof setInterval> | null = null;
    const startSocials = () => {
      if (!socialInterval) socialInterval = setInterval(refreshSocials, SOCIAL_TTL_MS);
    };
    const stopSocials = () => {
      if (socialInterval) {
        clearInterval(socialInterval);
        socialInterval = null;
      }
    };
    const onVis = () => {
      if (document.visibilityState === 'visible') startSocials();
      else stopSocials();
    };
    startSocials();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      dead = true;
      stopSocials();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // Botrix watch hours
  useEffect(() => {
    let dead = false;
    const load = () =>
      fetchBotrixLeaderboard()
        .then((rows) => {
          if (dead || rows.length === 0) return;
          setClanHours(Math.round(rows.reduce((sum, r) => sum + (r.watchtime || 0), 0) / 60));
        })
        .catch(() => {});
    load();
    const retry = setTimeout(load, 6000);
    return () => {
      dead = true;
      clearTimeout(retry);
    };
  }, []);

  const totalFollowers = useMemo(
    () => ['kick', 'tiktok', 'twitter', 'discord'].reduce((sum, platform) => sum + (socialRaw[platform] || 0), 0),
    [socialRaw],
  );

  const handleVote = async (optionId: number) => {
    if (!activePoll || localStorage.getItem(`voted_${activePoll.id}`)) return;
    const newOptions = activePoll.options.map((opt: any) => (opt.id === optionId ? { ...opt, votes: opt.votes + 1 } : opt));
    await supabase.from('polls').update({ options: newOptions }).eq('id', activePoll.id);
    setActivePoll({ ...activePoll, options: newOptions });
    localStorage.setItem(`voted_${activePoll.id}`, 'true');
  };

  useEffect(() => {
    const cards: SocialLink[] = [
      {
        name: 'KICK',
        url: LINKS.kick,
        icon: <KickIcon className="w-8 h-8" />,
        color: '',
        username: 'moscow',
        hex: '#53FC18',
        followerCount: socialStats['KICK'],
        specialDetail: lang === 'ar' ? 'البث المباشر والتفاعل اليومي' : 'Main live stream & chat',
      },
      {
        name: 'X',
        url: LINKS.twitter,
        icon: <XIcon className="w-7 h-7" />,
        color: '',
        username: '@Moscw0',
        hex: '#FFFFFF',
        followerCount: socialStats['X'],
        specialDetail: lang === 'ar' ? 'التحديثات والأخبار السريعة' : 'Updates & announcements',
      },
      {
        name: 'TikTok',
        url: LINKS.tiktok,
        icon: <TikTokIcon className="w-7 h-7" />,
        color: '',
        username: '@cmosccow',
        hex: '#FE2C55',
        followerCount: socialStats['TikTok'],
        specialDetail: lang === 'ar' ? 'أقوى المقاطع واللقطات' : 'Best clips & highlights',
      },
      {
        name: 'WhatsApp',
        url: LINKS.whatsapp,
        icon: <WhatsAppIcon className="w-7 h-7" />,
        color: '',
        username: lang === 'ar' ? 'قناة الواتساب' : 'WhatsApp Channel',
        hex: '#25D366',
        specialDetail: lang === 'ar' ? 'تنبيهات البث المباشر والتواصل' : 'Live alerts & updates',
      },
      {
        name: 'Discord',
        url: LINKS.discord,
        icon: <DiscordIcon className="w-7 h-7" />,
        color: '',
        username: 'discord.gg/moscoww',
        hex: '#5865F2',
        followerCount: socialStats['Discord'],
        specialDetail: lang === 'ar' ? 'افتتاح السيرفر اليوم!' : 'Grand opening today!',
      },
    ];
    setSocials(cards);
  }, [socialStats, lang]);

  const [streamInfo, setStreamInfo] = useState<StreamDetail>(() => {
    const cached = readStreamCache(CHANNEL_SLUG);
    if (cached) return { ...cached, isLive: true };
    return {
      isLive: false,
      viewers: 0,
      title: '',
      category: '',
      tags: [],
      startedAt: null,
      language: '',
      isMature: false,
      categoryViewers: 0,
      categoryTags: [],
      followers: 0,
      subTiers: 0,
      verified: true,
      chatMode: '',
      slowMode: false,
      messageInterval: 0,
      followersOnly: false,
      subsOnly: false,
      emotesOn: false,
    };
  });
  const [streamUpdatedAt, setStreamUpdatedAt] = useState<number | null>(null);

  useEffect(() => {
    if (!streamInfo.isLive || !streamInfo.title) return;
    try {
      localStorage.setItem(`moscow_stream_${CHANNEL_SLUG}`, JSON.stringify({ ...streamInfo, cachedAt: Date.now() }));
    } catch {
      /* storage full */
    }
  }, [streamInfo]);

  const t = TRANSLATIONS[lang];

  const fetchKickStatus = useCallback(async () => {
    try {
      const [channelData, videosRawData, clipsRawData] = await Promise.all([
        kickFetch(`https://kick.com/api/v2/channels/${CHANNEL_SLUG}`, true),
        kickFetch(`https://kick.com/api/v2/channels/${CHANNEL_SLUG}/videos`, true),
        kickFetch(`https://kick.com/api/v2/channels/${CHANNEL_SLUG}/clips?limit=5`, true),
      ]);

      const data = channelData;
      const videosArray = videosRawData?.videos || (Array.isArray(videosRawData) ? videosRawData : []);
      if (data) {
        const livestreamData = data.livestream || data.live_stream;
        const isLive = livestreamData && (livestreamData.is_live === true || livestreamData.is_live === 1);
        const room = data.chatroom || {};
        if (isLive) {
          const cat = livestreamData.categories?.[0];
          setStreamInfo({
            isLive: true,
            viewers: livestreamData.viewer_count || 0,
            title: livestreamData.session_title || livestreamData.title || 'Live Stream',
            category: cat?.name || 'Just Chatting',
            tags: livestreamData.tags ? livestreamData.tags.map((tg: any) => tg.name || tg) : [],
            startedAt: kickTime(livestreamData.start_time || livestreamData.created_at),
            language: livestreamData.language || '',
            isMature: !!livestreamData.is_mature,
            categoryViewers: cat?.viewers || 0,
            categoryTags: Array.isArray(cat?.tags) ? cat.tags : [],
            followers: data.followers_count || 0,
            subTiers: (data.subscriber_badges || []).length,
            verified: !!data.verified,
            chatMode: room.chat_mode || '',
            slowMode: !!room.slow_mode,
            messageInterval: room.message_interval || 0,
            followersOnly: !!room.followers_mode,
            subsOnly: !!room.subscribers_mode,
            emotesOn: !!room.emotes_mode,
          });
        } else {
          setStreamInfo((prev) => ({
            ...prev,
            isLive: false,
            viewers: 0,
            title: '',
            startedAt: null,
            followers: data.followers_count || prev.followers,
            subTiers: (data.subscriber_badges || []).length || prev.subTiers,
            verified: !!data.verified,
            chatMode: room.chat_mode || prev.chatMode,
            slowMode: !!room.slow_mode,
            messageInterval: room.message_interval || 0,
            followersOnly: !!room.followers_mode,
            subsOnly: !!room.subscribers_mode,
            emotesOn: !!room.emotes_mode,
          }));
        }
        if (data.followers_count !== undefined) {
          const count = Number(data.followers_count);
          if (count > 0) {
            setSocialStats((prev) => ({ ...prev, KICK: formatFollowerCount(count) }));
            setSocialRaw((prev) => ({ ...prev, kick: count }));
          }
        }
      }

      if (videosArray?.length > 0) {
        setLastSession(videosArray[0]);
        setPastSessions(videosArray.slice(1, 4));
      } else {
        const streams = data?.previous_livestreams || data?.recent_streams || [];
        if (streams?.length > 0) {
          setLastSession(streams[0]);
          setPastSessions(streams.slice(1, 4));
        }
      }

      setStreamUpdatedAt(Date.now());
      const clipsData = clipsRawData?.data || clipsRawData;
      const clipsArray = clipsData?.clips || (Array.isArray(clipsData) ? clipsData : clipsData?.data && Array.isArray(clipsData.data) ? clipsData.data : []);
      setClips(Array.isArray(clipsArray) ? clipsArray.slice(0, 3) : []);
    } catch (err) {
      console.warn('[moscow] kick status fetch failed', err);
    }
  }, []);

  useEffect(() => {
    fetchKickStatus();
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (!timer) timer = setInterval(fetchKickStatus, 60000);
    };
    const stop = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        fetchKickStatus();
        start();
      } else stop();
    };
    start();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [fetchKickStatus]);

  const handleShare = async () => {
    const shareUrl = LINKS.kick;
    if (navigator.share) {
      try {
        await navigator.share({ title: t.shareTitle, text: t.shareText, url: shareUrl });
      } catch {
        /* dismissed */
      }
    } else {
      try {
        await navigator.clipboard.writeText(shareUrl);
      } catch {
        /* clipboard blocked */
      }
      alert(t.copied);
    }
  };

  const showTheater = streamInfo.isLive;
  const showDebrief = !streamInfo.isLive && !!lastSession;

  const kickCard = socials.find((s) => s.name === 'KICK');
  const restSocials = socials.filter((s) => s.name !== 'KICK');

  const lastViews = Number(lastSession?.views ?? lastSession?.video?.views ?? 0);
  const lastDur = Number(lastSession?.duration ?? 0);
  const followersStat = { label: lang === 'ar' ? 'متابع' : 'Followers', value: kickCard?.followerCount || '—' };
  const kickStats = streamInfo.isLive
    ? [
        { label: lang === 'ar' ? 'مشاهدون الآن' : 'Watching now', value: streamInfo.viewers > 0 ? streamInfo.viewers.toLocaleString('en-US') : '—' },
        { label: lang === 'ar' ? 'على الهواء منذ' : 'On air for', value: <LiveClock since={streamInfo.startedAt} /> },
        followersStat,
      ]
    : [
        followersStat,
        ...(lastViews > 0 ? [{ label: lang === 'ar' ? 'مشاهدات آخر بث' : 'Last views', value: formatFollowerCount(lastViews) }] : []),
        ...(lastDur > 0 ? [{ label: lang === 'ar' ? 'مدة آخر بث' : 'Last length', value: fmtClock(lastDur) }] : []),
        ...(lastViews === 0 && lastDur === 0
          ? [{ label: lang === 'ar' ? 'حالة القناة' : 'Status', value: lang === 'ar' ? 'شريك موثّق' : 'Verified' }]
          : []),
      ];
  const kickStatus = streamInfo.isLive
    ? lang === 'ar'
      ? `متصل الآن${streamInfo.category ? ` • ${streamInfo.category}` : ''}`
      : `LIVE NOW${streamInfo.category ? ` • ${streamInfo.category}` : ''}`
    : lastSession?.created_at
      ? lang === 'ar'
        ? `غير متصل • آخر بث ${timeAgoLang(String(lastSession.created_at), lang)}`
        : `Offline • last stream ${timeAgoLang(String(lastSession.created_at), lang)}`
      : lang === 'ar'
        ? 'غير متصل حالياً'
        : 'Currently offline';

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  const navLinks = useMemo(() => {
    const hasSchedule = (isScheduleActive && schedule.length > 0) || (isFaqActive && faqs.length > 0);
    const links = [
      { id: 'socials', ar: 'التواصل', en: 'Socials' },
      ...(showTheater ? [{ id: 'live', ar: 'البث', en: 'Live' }] : []),
      { id: 'discord', ar: 'الدسكورد', en: 'Discord' },
      { id: 'support', ar: 'الدعم', en: 'Support' },
      { id: 'moderators', ar: 'المشرفون', en: 'Mods' },
      ...(showDebrief ? [{ id: 'report', ar: 'الجلسة', en: 'Session' }] : []),
    ];
    if (hasSchedule) links.push({ id: 'schedule', ar: 'الجدول', en: 'Schedule' });
    links.push(
      { id: 'kick', ar: 'كيك', en: 'Kick' },
      { id: 'legends', ar: 'الأساطير', en: 'Legends' },
      { id: 'library', ar: 'اللقطات', en: 'Clips' },
    );
    return links;
  }, [showTheater, showDebrief, isScheduleActive, isFaqActive, schedule.length, faqs.length]);

  const [activeSection, setActiveSection] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  const goToSection = useCallback((id: string) => {
    const jump = () => {
      const el = document.getElementById(id);
      if (!el) return false;
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return true;
    };
    if (jump()) return;
    let guard = 0;
    const step = () => {
      if (jump() || guard++ > 30) return;
      window.scrollTo(0, window.scrollY + window.innerHeight * 0.85);
      window.setTimeout(step, 220);
    };
    window.setTimeout(step, 220);
  }, []);

  useEffect(() => {
    let raf = 0;
    const ids = navLinks.map((n) => n.id);
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const line = window.scrollY + 180;
        let current = '';
        for (const id of ids) {
          const el = document.getElementById(id);
          if (el && el.getBoundingClientRect().top + window.scrollY <= line) current = id;
        }
        setActiveSection(current);
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [navLinks]);

  const theaterNo = '02';
  const discordNo = showTheater ? '03' : '02';
  const supportNo = showTheater ? '04' : '03';
  const modsNo = showTheater ? '05' : '04';
  const debriefNo = showTheater ? '06' : '05';

  return (
    <div className={`grain relative min-h-screen w-full overflow-x-hidden ${lang === 'ar' ? 'font-arabic' : 'font-sans'}`}>
      <ArenaBackground />
      <div className="relative z-10 w-full max-w-[1200px] mx-auto px-3 sm:px-4 md:px-8 pb-10 overflow-clip">
        {/* ===== NAV ===== */}
        <header className="sticky top-2 md:top-5 z-50">
          <div
            className="absolute -top-8 inset-x-8 h-16 rounded-full pointer-events-none"
            aria-hidden="true"
            style={{ background: 'radial-gradient(ellipse 60% 100% at 50% 50%, rgba(226,232,240,0.12) 0%, transparent 70%)' }}
          />
          <nav
            className="relative flex items-center justify-between gap-2 px-3 sm:px-4 md:px-6 py-2.5 rounded-2xl bg-wine-900/92 border border-gold/15 shadow-[0_18px_50px_rgba(0,0,0,0.75)] overflow-hidden"
            aria-label="Main"
          >
            <span className="absolute top-0 inset-x-10 h-[2px] rounded-full bg-gradient-to-r from-transparent via-gold/75 to-transparent pointer-events-none" aria-hidden="true" />
            <a href="#top" className="nav-brand group flex items-center gap-2.5 shrink-0 min-w-0">
              <span className="relative w-10 h-10 rounded-[14px] overflow-hidden border border-gold/40 bg-wine-950 shadow-[0_0_20px_rgba(226,232,240,0.2)] shrink-0 block transition-transform duration-500 group-hover:scale-105">
                <img src={branding.profileImage} alt="Moscow logo" className="w-full h-full object-cover" />
                <span className={`absolute bottom-1 end-1 w-2 h-2 rounded-full ring-2 ring-wine-950 ${streamInfo.isLive ? 'bg-crimson animate-pulse' : 'bg-white/30'}`} />
              </span>
              <span className="hidden min-[420px]:block leading-none min-w-0">
                <span className="flex items-center gap-1.5">
                  <span className="nav-wm font-gaming text-[20px] leading-[1.1] tracking-[0.06em]" dir="ltr">
                    MOSCOW
                  </span>
                  {streamInfo.isLive && (
                    <span className="text-[8px] font-black px-1.5 py-[3px] rounded-md bg-crimson text-white tracking-widest animate-pulse" dir="ltr">
                      LIVE
                    </span>
                  )}
                </span>
                <span className="block text-[9px] font-bold text-gold-deep mt-1.5 truncate">{t.headerTitle}</span>
              </span>
            </a>

            <div className="hidden lg:flex items-center gap-0.5 text-[12.5px] font-black">
              {navLinks.map((n) => {
                const on = activeSection === n.id;
                return (
                  <a
                    key={n.id}
                    href={`#${n.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      goToSection(n.id);
                    }}
                    className={`px-3 py-2 rounded-xl transition-all duration-300 ${
                      on ? 'text-wine-950' : 'text-white/55 hover:text-white hover:bg-white/[0.06]'
                    }`}
                    style={
                      on
                        ? {
                            background: 'linear-gradient(150deg, #FFFFFF, #E2E8F0 58%, #94A3B8)',
                            boxShadow: '0 8px 20px -8px rgba(226,232,240,0.55), inset 0 1px 0 rgba(255,255,255,0.7)',
                          }
                        : undefined
                    }
                  >
                    {lang === 'en' ? n.en : n.ar}
                  </a>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <span
                className={`hidden sm:inline-flex items-center gap-2 text-[11px] font-black px-3 py-2 rounded-full border ${
                  streamInfo.isLive ? 'border-crimson/60 bg-crimson/15 text-crimson-soft' : 'border-gold/20 bg-white/5 text-white/55'
                }`}
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${streamInfo.isLive ? 'bg-crimson animate-pulse shadow-[0_0_10px_#DC2626]' : 'bg-white/30'}`} />
                {streamInfo.isLive ? t.status : t.statusOffline}
                {streamInfo.isLive && streamInfo.viewers > 0 && <span dir="ltr">• {streamInfo.viewers.toLocaleString()}</span>}
              </span>

              <button
                onClick={() => setMenuOpen((v) => !v)}
                aria-label={lang === 'en' ? 'Sections' : 'الأقسام'}
                aria-expanded={menuOpen}
                className={`btn-arena lg:hidden w-11 h-11 rounded-xl border flex items-center justify-center active:scale-95 transition-colors ${
                  menuOpen ? 'bg-gold text-wine-950 border-gold' : 'bg-white/[0.06] border-gold/15 text-white/75 hover:text-white'
                }`}
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                  {menuOpen ? <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" /> : <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h10" />}
                </svg>
              </button>

              <button
                onClick={() => fetchKickStatus()}
                aria-label="Refresh"
                className="btn-arena w-11 h-11 rounded-xl bg-white/[0.06] border border-gold/15 text-white/65 hover:text-white active:scale-95 flex items-center justify-center"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              </button>

              <button
                onClick={() => setLang((p) => (p === 'en' ? 'ar' : 'en'))}
                className="btn-arena h-11 px-4 sm:px-5 rounded-xl bg-gradient-to-b from-white to-gold-deep text-wine-950 text-xs font-black tracking-wider active:scale-95 shadow-[0_0_24px_rgba(226,232,240,0.3)]"
              >
                {lang === 'en' ? 'عربي' : 'EN'}
              </button>
            </div>
          </nav>

          {menuOpen && (
            <div className="lg:hidden absolute top-full inset-x-0 mt-2 z-50 animate-slide-down">
              <div className="rounded-2xl border border-gold/20 bg-wine-950/97 backdrop-blur-xl shadow-[0_28px_70px_rgba(0,0,0,0.8)] p-2">
                <p className="px-3 pt-2 pb-2.5 text-[9px] font-black tracking-[0.3em] text-gold-deep uppercase">{lang === 'en' ? 'SECTIONS' : 'الأقسام'}</p>
                {navLinks.map((n) => {
                  const on = activeSection === n.id;
                  return (
                    <a
                      key={n.id}
                      href={`#${n.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        setMenuOpen(false);
                        goToSection(n.id);
                      }}
                      className={`flex items-center gap-2.5 px-3.5 py-3 rounded-xl text-[13px] font-black transition-colors ${
                        on ? 'bg-gold/[0.13] text-gold-light' : 'text-white/65 hover:bg-white/[0.06] hover:text-white'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${on ? 'bg-gold shadow-[0_0_8px_#E2E8F0]' : 'bg-white/20'}`} />
                      {lang === 'en' ? n.en : n.ar}
                    </a>
                  );
                })}
              </div>
            </div>
          )}

          {/* Mobile status strip */}
          <div className="sm:hidden mt-2 rounded-2xl p-[1px] bg-gradient-to-b from-white/15 via-white/[0.06] to-transparent">
            <div className="rounded-[15px] bg-black/75 overflow-hidden">
              <div className={`h-[2px] ${streamInfo.isLive ? 'bg-gradient-to-l from-crimson via-crimson/45 to-transparent' : 'bg-gradient-to-l from-white/25 via-white/10 to-transparent'}`} />
              <div className="px-4 py-2.5 flex items-center justify-center gap-2">
                <span className={`w-2 h-2 rounded-full shrink-0 ${streamInfo.isLive ? 'bg-crimson animate-pulse shadow-[0_0_10px_#DC2626]' : 'bg-white/30'}`} />
                <p className={`text-[11px] font-black ${streamInfo.isLive ? 'text-crimson-soft' : 'text-white/65'}`}>
                  {streamInfo.isLive ? `${t.status}${streamInfo.viewers > 0 ? ` • ${streamInfo.viewers.toLocaleString()} ${t.viewers}` : ''}` : t.statusOffline}
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* ===== HERO ===== */}
        <section id="top" className="pt-6 md:pt-10 pb-6 md:pb-8 overflow-clip">
          <div className="grid lg:grid-cols-[1.15fr_0.85fr] gap-8 lg:gap-10 items-center justify-items-center lg:justify-items-stretch">
            <div className="animate-fade-in-up w-full max-w-xl text-center lg:text-start order-2 lg:order-1">
              <div className="inline-block max-w-full">
                <h1
                  className="wm-mark relative font-heading font-black leading-[0.95] tracking-[0.04em] whitespace-nowrap select-none text-[clamp(44px,12.5vw,98px)] lg:text-[92px] xl:text-[106px]"
                  dir="ltr"
                  aria-label="Moscow"
                >
                  <span aria-hidden="true" className="wm-depth wm-depth-2 font-heading font-black leading-[0.95] tracking-[0.04em]">
                    MOSCOW
                  </span>
                  <span aria-hidden="true" className="wm-depth wm-depth-1 font-heading font-black leading-[0.95] tracking-[0.04em]">
                    MOSCOW
                  </span>
                  <span aria-hidden="true" className="relative z-10 inline-flex whitespace-nowrap">
                    <span className="wm-letter wm-stroke">M</span>
                    <span className="wm-letter wm-stroke">O</span>
                    <span className="wm-letter wm-stroke">S</span>
                    <span className="wm-letter wm-stroke">C</span>
                    <span className="wm-letter wm-stroke">O</span>
                    <span className="wm-letter wm-stroke">W</span>
                  </span>
                  <span aria-hidden="true" className="wm-sheen font-heading font-black leading-[0.95] tracking-[0.04em] z-20">
                    MOSCOW
                  </span>
                </h1>
              </div>
              <p className="flex items-center justify-center lg:justify-start gap-2.5 font-gaming text-sm sm:text-lg md:text-xl text-gold-deep mt-2 tracking-[0.22em]" dir="ltr">
                <span>KICK PARTNER</span>
                <span className="w-1.5 h-1.5 rounded-full bg-crimson shadow-[0_0_8px_#DC2626]" aria-hidden="true" />
                <span className="text-white/75">KUWAIT</span>
              </p>

              {/* Partner crest badge */}
              <div className="mt-3.5 inline-flex flex-wrap items-center justify-center lg:justify-start gap-2.5">
                <a
                  href={LINKS.kick}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="clan-crest card-sheen"
                  dir="ltr"
                  title={lang === 'ar' ? 'قناة موسكو على كيك' : 'Moscow on Kick'}
                >
                  <span className="clan-crest-shield" aria-hidden="true">
                    <KickIcon className="w-5 h-5 text-[#53FC18]" />
                  </span>
                  <span className="clan-crest-txt">
                    <i>VERIFIED STREAMER</i>
                    <em>KICK PARTNER</em>
                  </span>
                  <span className="clan-crest-go" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
                      <path d="M7 17 17 7M9 7h8v8" />
                    </svg>
                  </span>
                </a>
                <span className="clan-tag" dir="ltr">
                  #MOSCOW
                </span>
              </div>

              <p className="text-white/70 text-[15px] md:text-lg leading-relaxed max-w-xl mt-4 md:mt-5 font-medium mx-auto lg:mx-0">{t.bio}</p>
              <div className="flex flex-wrap justify-center lg:justify-start gap-2 sm:gap-2.5 mt-4 md:mt-5">
                {t.tags.map((tag: string, i: number) => (
                  <span key={i} className="px-3.5 sm:px-4 py-1.5 rounded-full bg-white/[0.05] border border-gold/15 text-[11px] sm:text-xs font-bold text-white/80">
                    #{tag}
                  </span>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 mt-6 md:mt-7">
                <a
                  href={LINKS.kick}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-arena inline-flex items-center justify-center gap-2.5 px-7 py-4 sm:py-3.5 rounded-2xl bg-gradient-to-b from-white to-gold-deep text-wine-950 font-black text-[15px] md:text-base shadow-[0_0_35px_rgba(226,232,240,0.3)] active:scale-[0.98]"
                >
                  <svg className="w-5 h-5 fill-current shrink-0" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                  {t.watchLive}
                </a>
                <a
                  href={LINKS.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-arena inline-flex items-center justify-center gap-2.5 px-7 py-4 sm:py-3.5 rounded-2xl bg-white/[0.06] border border-gold/25 text-white font-black text-[15px] md:text-base hover:bg-gold/[0.12] hover:border-gold/60 hover:shadow-[0_0_28px_rgba(226,232,240,0.22)] active:scale-[0.98] transition-all duration-300"
                >
                  <WhatsAppIcon className="w-5 h-5 shrink-0 text-[#25D366]" />
                  {t.joinWhatsapp}
                </a>
              </div>

              <div className="grid grid-cols-3 w-full gap-2 sm:gap-3 mt-6 md:mt-8">
                {[
                  { v: formatFollowerCount(totalFollowers) || '—', l: t.statsTotal, hot: true },
                  { v: clanHours > 0 ? formatFollowerCount(clanHours) : '—', l: t.statsHours },
                  { v: '5', l: t.statsPlatforms },
                ].map((s, i) => (
                  <div key={i} className={`stat-tile ${s.hot ? 'stat-tile-hot' : ''}`}>
                    <span className="stat-tile-line" aria-hidden="true" />
                    <p className="stat-tile-v font-gaming truncate" dir="ltr">
                      {s.v}
                    </p>
                    <p className="stat-tile-l truncate">{s.l}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Profile visual */}
            <div className="flex justify-center lg:justify-start animate-fade-in w-full order-1 lg:order-2" style={{ animationDelay: '150ms' }}>
              <div className="relative mx-6 sm:mx-8" onMouseEnter={() => setIsHoveringProfile(true)} onMouseLeave={() => setIsHoveringProfile(false)}>
                <div className="profile-3d-ring" />
                <div className="profile-3d-ring-inner" />
                <div className="tech-corner tech-corner-tl" />
                <div className="tech-corner tech-corner-tr" />
                <div className="tech-corner tech-corner-bl" />
                <div className="tech-corner tech-corner-br" />
                <div className="relative w-48 h-48 sm:w-64 sm:h-64 md:w-72 md:h-72 rounded-full overflow-hidden border-2 border-gold/35 shadow-[0_0_70px_rgba(226,232,240,0.2)] bg-wine-950 transition-transform duration-500 hover:scale-[1.03]">
                  <div className="profile-scanner" />
                  <img
                    src={branding.profileImage}
                    alt="Moscow"
                    className={`w-full h-full object-cover transition-transform duration-700 ${isHoveringProfile ? 'scale-110 rotate-1' : ''}`}
                    loading="eager"
                  />
                  <div className="absolute inset-0 shadow-[inset_0_0_40px_rgba(0,0,0,0.7)] pointer-events-none" />
                </div>
                <div className="absolute -bottom-2 -end-2 z-20">
                  <div className="relative w-11 h-11 sm:w-13 sm:h-13 flex items-center justify-center">
                    <div className="absolute inset-0 bg-white/20 rounded-2xl blur-lg opacity-35 animate-pulse" />
                    <div className="relative w-11 h-11 sm:w-12 sm:h-12 bg-wine-950 rounded-2xl border border-gold/45 flex items-center justify-center rotate-6 shadow-xl">
                      <KickIcon className="w-5 h-5 sm:w-6 sm:h-6 text-[#53FC18] -rotate-6" />
                    </div>
                  </div>
                </div>
                <div className={`absolute -top-3 -start-4 sm:-start-8 z-20 glass border rounded-2xl px-3.5 py-2 shadow-xl animate-float-soft max-w-[160px] ${streamInfo.isLive ? 'border-crimson/55' : 'border-gold/25'}`}>
                  <p className="text-[8px] sm:text-[9px] font-black tracking-widest text-white/45 uppercase">
                    {streamInfo.isLive ? (lang === 'en' ? 'WATCHING' : 'مشاهد') : lang === 'en' ? 'STATUS' : 'الحالة'}
                  </p>
                  <p className={`text-xs sm:text-sm font-black truncate ${streamInfo.isLive ? 'text-crimson-soft' : 'text-white/85'}`} dir="ltr">
                    {streamInfo.isLive ? streamInfo.viewers.toLocaleString() : t.statusOffline}
                  </p>
                </div>
                <div className="absolute top-1/2 -translate-y-1/2 -end-5 md:-end-12 z-20 glass border border-gold/30 rounded-2xl px-3.5 py-2 shadow-xl animate-float hidden min-[420px]:block" style={{ animationDelay: '-2s' }}>
                  <p className="text-[8px] sm:text-[9px] font-black tracking-widest text-gold-deep uppercase" dir="ltr">
                    KICK
                  </p>
                  <p className="text-xs sm:text-sm font-black text-white" dir="ltr">
                    {socialStats['KICK']}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <Marquee lang={lang} />

        {/* ===== SOCIALS BENTO (1 Featured Kick + 4 Balanced Cards) ===== */}
        <section id="socials" className="pt-12 md:pt-16 scroll-mt-28">
          <Reveal>
            <SectionHeading no="01" title={t.socialsTitle} sub={t.socialsSub} en="SOCIAL ARENA" />
          </Reveal>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 md:gap-4 items-stretch">
            {kickCard && (
              <Reveal delay={0} className="lg:col-span-5 h-full">
                <SocialCard social={kickCard} index={0} featured live={streamInfo.isLive} lang={lang} status={kickStatus} stats={kickStats} />
              </Reveal>
            )}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
              {restSocials.map((s, i) => (
                <Reveal key={s.name} delay={Math.min((i + 1) * 70, 300)} className="h-full">
                  <SocialCard social={s} index={i + 1} lang={lang} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* ===== LIVE THEATER (only while live) ===== */}
        {showTheater && (
          <section id="live" className="relative pt-12 md:pt-16 scroll-mt-28 animate-slide-down">
            <div
              className="pointer-events-none absolute -top-10 right-[8%] w-[420px] h-[220px] rounded-full"
              style={{ background: 'radial-gradient(ellipse, rgba(226,232,240,0.12) 0%, transparent 68%)' }}
            />
            <div
              className="pointer-events-none absolute bottom-0 left-[5%] w-[320px] h-[190px] rounded-full"
              style={{ background: 'radial-gradient(ellipse, rgba(220,38,38,0.18) 0%, transparent 68%)' }}
            />
            <Reveal>
              <SectionHeading no={theaterNo} title={t.theaterTitle} sub={`${streamInfo.viewers.toLocaleString()} ${t.viewers}`} en="LIVE THEATER" />
            </Reveal>
            <Suspense fallback={<div className="w-full h-[520px] rounded-[32px] border border-gold/15 bg-white/[0.02] animate-pulse" />}>
              <LiveTheater lang={lang} stream={streamInfo} channelSlug={CHANNEL_SLUG} updatedAt={streamUpdatedAt} onRefresh={fetchKickStatus} onShare={handleShare} />
            </Suspense>
          </section>
        )}

        {/* ===== DISCORD GRAND OPENING ===== */}
        <section id="discord" className="pt-12 md:pt-16 scroll-mt-28">
          <Reveal>
            <SectionHeading no={discordNo} title={t.discordTitle} sub={t.discordSub} en="DISCORD OPENING" />
          </Reveal>
          <Reveal delay={70}>
            <Suspense fallback={<div className="w-full h-80 rounded-[30px] border border-gold/15 bg-white/[0.02] animate-pulse" />}>
              <DiscordOpening lang={lang} />
            </Suspense>
          </Reveal>
        </section>

        {/* ===== SUPPORT ===== */}
        <section id="support" className="pt-12 md:pt-16 scroll-mt-28">
          <Reveal>
            <SectionHeading no={supportNo} title={t.supportTitle} sub={t.supportSub} en="SUPPORT" />
          </Reveal>
          <Reveal delay={80}>
            <SupportArena lang={lang} supporters={supporters} />
          </Reveal>
        </section>

        {/* ===== MODERATORS ===== */}
        <section id="moderators" className="pt-12 md:pt-16 scroll-mt-28">
          <Reveal>
            <SectionHeading no={modsNo} title={t.modsTitle} sub={t.modsSub} en="MODERATORS" />
          </Reveal>
          <Reveal delay={80}>
            <Suspense fallback={<div className="w-full h-72 rounded-[26px] border border-gold/15 bg-white/[0.02] animate-pulse" />}>
              <DeferredMount minHeight={300}>
                <ModeratorsSection lang={lang} />
              </DeferredMount>
            </Suspense>
          </Reveal>
        </section>

        {/* ===== LAST SESSION REPORT (only when offline AND Kick VOD data exists) ===== */}
        {showDebrief && (
          <section id="report" className="relative pt-12 md:pt-16 scroll-mt-28">
            <div
              className="pointer-events-none absolute -top-8 left-[6%] w-[380px] h-[200px] rounded-full"
              style={{ background: 'radial-gradient(ellipse, rgba(226,232,240,0.09) 0%, transparent 68%)' }}
            />
            <Reveal>
              <SectionHeading no={debriefNo} title={t.debriefTitle} sub={t.debriefSub} en="MISSION DEBRIEF" />
            </Reveal>
            <LastSessionReport lang={lang} data={lastSession} clips={clips} past={pastSessions} />
          </section>
        )}

        {/* ===== POLL ===== */}
        {activePoll && (
          <section className="pt-12 md:pt-16">
            <Reveal>
              <div className="relative overflow-hidden rounded-[28px] border border-gold/15 bg-wine-950/92 p-6 md:p-9 shadow-2xl">
                <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-l from-transparent via-crimson to-transparent" />
                <div className="flex items-center justify-center gap-3 mb-7">
                  <span className="w-2 h-2 rounded-full bg-crimson shadow-[0_0_10px_#DC2626] animate-pulse" />
                  <h3 className="text-lg md:text-2xl font-black text-white text-center">{activePoll.question}</h3>
                  <span className="w-2 h-2 rounded-full bg-crimson shadow-[0_0_10px_#DC2626] animate-pulse" />
                </div>
                <div className="flex flex-col gap-3 max-w-2xl mx-auto">
                  {activePoll.options.map((opt: any) => {
                    const total = activePoll.options.reduce((s: number, o: any) => s + o.votes, 0);
                    const pct = total === 0 ? 0 : Math.round((opt.votes / total) * 100);
                    const voted = !!localStorage.getItem(`voted_${activePoll.id}`);
                    return (
                      <button
                        key={opt.id}
                        onClick={() => handleVote(opt.id)}
                        disabled={voted}
                        className={`relative overflow-hidden rounded-2xl border p-4 md:p-5 transition-all duration-300 text-start ${
                          voted ? 'border-white/[0.07] bg-white/[0.03] cursor-default' : 'border-gold/15 bg-black/40 hover:border-crimson/50 hover:-translate-y-0.5'
                        }`}
                      >
                        {voted && <span className="absolute top-0 bottom-0 end-0 bg-gradient-to-l from-crimson/25 to-transparent transition-all duration-1000" style={{ width: `${pct}%` }} />}
                        <span className="relative z-10 flex justify-between items-center gap-3">
                          <span className="font-black text-white">{opt.text}</span>
                          {voted && (
                            <span className="text-sm font-black text-white/60" dir="ltr">
                              {pct}% ({opt.votes})
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-center text-[10px] text-white/30 mt-6 font-black tracking-[0.3em] uppercase">{t.pollLive}</p>
              </div>
            </Reveal>
          </section>
        )}

        {/* ===== DYNAMIC SUPABASE WIDGETS ===== */}
        {(sponsors.length > 0 || clipsList.length > 0) && (
          <section className="pt-12 md:pt-16 grid lg:grid-cols-2 gap-8 items-start">
            <Reveal>
              <SponsorsSection sponsors={sponsors} />
            </Reveal>
            <Reveal delay={100}>
              <ClipsSection clips={clipsList} />
            </Reveal>
          </section>
        )}

        {((isScheduleActive && schedule.length > 0) || (isFaqActive && faqs.length > 0)) && (
          <div id="schedule" className="pt-4 scroll-mt-28">
            {isScheduleActive && (
              <Reveal>
                <ScheduleSection schedule={schedule} />
              </Reveal>
            )}
            {isFaqActive && (
              <Reveal>
                <FAQSection faqs={faqs} />
              </Reveal>
            )}
          </div>
        )}

        <section className="pt-12 md:pt-16">
          <Reveal>
            <Suspense fallback={<div className="w-full h-40 rounded-[26px] border border-gold/15 bg-white/[0.02] animate-pulse" />}>
              <DeferredMount minHeight={180}>
                <StatsSection lang={lang} />
              </DeferredMount>
            </Suspense>
          </Reveal>
        </section>

        {/* ===== FOOTER ===== */}
        <footer className="mt-16 md:mt-24 rounded-[28px] border border-gold/15 bg-black/85 overflow-hidden relative">
          <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-l from-transparent via-crimson/70 to-transparent" />
          <div className="p-8 md:p-12 text-center relative">
            <p className="font-heading font-black text-[13vw] md:text-[108px] leading-none text-stroke opacity-35 select-none whitespace-nowrap" dir="ltr" aria-hidden="true">
              MOSCOW
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 -mt-4 md:-mt-8 relative">
              {socials.map((s) => (
                <a
                  key={s.name}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.name}
                  className="btn-arena w-11 h-11 rounded-xl bg-white/[0.05] border border-gold/15 flex items-center justify-center text-white/65 hover:text-white hover:border-gold/50"
                >
                  <span className="scale-[0.8] block">{s.icon}</span>
                </a>
              ))}
            </div>
            <p className="text-[11px] font-black tracking-[0.28em] text-white/45 mt-7 uppercase" dir="ltr">
              KICK.COM/MOSCOW · CREATORS.SA/MOSCOW
            </p>
            <p className="text-[11px] text-white/35 mt-2">{t.footer}</p>
          </div>
        </footer>
      </div>

      {media && (
        <Suspense fallback={null}>
          <MediaModal target={media} onClose={() => setMedia(null)} channelSlug={CHANNEL_SLUG} lang={lang} />
        </Suspense>
      )}
    </div>
  );
}
