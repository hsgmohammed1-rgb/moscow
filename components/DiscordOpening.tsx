import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Language } from '../types';
import { DiscordIcon } from './Icons';

const DISCORD_URL = 'https://discord.gg/moscoww';
const SERVER_ID = '1562806476454760548';
const SERVER_ICON =
  'https://cdn.discordapp.com/icons/1562806476454760548/a_467f46e456239e4a7aed16e69293b774.webp?size=3072&animated=true';
const SERVER_BANNER =
  'https://cdn.discordapp.com/banners/1562806476454760548/a_5e0ac127b7ef6af0783d784c37958a87.webp?size=1280&animated=true';

interface DiscordInviteMeta {
  name: string;
  members: number;
  online: number;
}

/* شرارات لحظة القص — موزّعة دائرياً حول مركز الشريط */
const SPARKS = Array.from({ length: 30 }, (_, i) => {
  const angle = (i / 30) * Math.PI * 2 + 0.35;
  const dist = 70 + (i % 5) * 34;
  const palette = ['#FFFFFF', '#DCE6F7', '#DC2626', '#8E0F22', '#5865F2'];
  return {
    id: i,
    tx: `${Math.round(Math.cos(angle) * dist)}px`,
    ty: `${Math.round(Math.sin(angle) * dist)}px`,
    color: palette[i % palette.length],
    size: 4 + (i % 4) * 2.6,
    delay: (i % 7) * 12,
  };
});

/* غبار ذهبي عائم في المسرح */
const DUST = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  left: (i * 37) % 96,
  bottom: (i * 23) % 70,
  size: 2 + (i % 3) * 1.8,
  delay: -(i * 1.35),
  dur: 9 + (i % 5) * 2.4,
}));

export const DiscordOpening: React.FC<{ lang: Language }> = ({ lang }) => {
  const ar = lang === 'ar';
  const [meta, setMeta] = useState<DiscordInviteMeta>({
    name: 'Moscow community',
    members: 39,
    online: 16,
  });
  const [cutting, setCutting] = useState(false);
  const [opened, setOpened] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(0); // 0 → 100 (منتصف الشريط)
  const [flash, setFlash] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const celebrateRef = useRef<(() => void) | null>(null);
  const draggingRef = useRef(false);
  const movedRef = useRef(false);
  const progressRef = useRef(0);
  const busyRef = useRef(false);

  useEffect(() => {
    let dead = false;
    fetch('https://discord.com/api/v9/invites/moscoww?with_counts=true')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (dead || !d) return;
        setMeta({
          name: d?.guild?.name || 'Moscow community',
          members: Number(d?.approximate_member_count || 39),
          online: Number(d?.approximate_presence_count || 16),
        });
      })
      .catch(() => {});
    return () => {
      dead = true;
    };
  }, []);

  /* ============ محرّك الكونفيتي (canvas) ============ */
  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const COLORS = ['#FFFFFF', '#DCE6F7', '#9AA7B8', '#DC2626', '#8E0F22', '#5865F2', '#C3CFE2'];
    type Shape = 'rect' | 'streamer' | 'circle' | 'foil' | 'star';
    type P = {
      x: number; y: number; vx: number; vy: number;
      size: number; rot: number; vr: number;
      color: string; life: number; max: number; shape: Shape; drag: number;
    };
    const parts: P[] = [];
    const MAX = reduced ? 140 : 780;
    let W = 0;
    let H = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = stage.clientWidth;
      H = stage.clientHeight;
      canvas.width = Math.max(1, Math.floor(W * dpr));
      canvas.height = Math.max(1, Math.floor(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(stage);

    const pickShape = (): Shape => {
      const r = Math.random();
      return r < 0.4 ? 'rect' : r < 0.6 ? 'streamer' : r < 0.77 ? 'circle' : r < 0.9 ? 'foil' : 'star';
    };
    const add = (x: number, y: number, vx: number, vy: number, life = 160) => {
      if (parts.length >= MAX) parts.shift();
      parts.push({
        x, y, vx, vy,
        size: 5 + Math.random() * 10,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.32,
        color: COLORS[(Math.random() * COLORS.length) | 0],
        life: 0,
        max: life + Math.random() * 100,
        shape: pickShape(),
        drag: 0.992 + Math.random() * 0.006,
      });
    };
    const burst = (
      cx: number, cy: number, n: number, power: number, spread = Math.PI * 2, base = -Math.PI / 2
    ) => {
      for (let i = 0; i < n; i++) {
        const a = base + (Math.random() - 0.5) * spread;
        const sp = power * (0.35 + Math.random() * 0.9);
        add(cx, cy, Math.cos(a) * sp, Math.sin(a) * sp, 150);
      }
    };

    let until = 0;
    celebrateRef.current = () => {
      const b = stage.getBoundingClientRect();
      const r = rigRef.current ? rigRef.current.getBoundingClientRect() : b;
      const cx = r.left - b.left + r.width * 0.5;
      const cy = r.top - b.top + r.height * 0.5;
      burst(cx, cy, reduced ? 70 : 300, 17);
      burst(cx, cy, reduced ? 20 : 90, 30, Math.PI * 0.55, -Math.PI / 2);
      burst(r.left - b.left + 14, cy + 10, reduced ? 20 : 110, 13, Math.PI * 0.9, -Math.PI / 2 + 0.75);
      burst(r.right - b.left - 14, cy + 10, reduced ? 20 : 110, 13, Math.PI * 0.9, -Math.PI / 2 - 0.75);
      until = performance.now() + (reduced ? 1300 : 4800);
    };

    const drawOne = (p: P, alpha: number) => {
      const s = p.size;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.shape === 'rect') {
        ctx.fillRect(-s * 0.5, -s * 0.3, s, s * 0.6);
      } else if (p.shape === 'streamer') {
        const bend = Math.sin(p.rot * 2) * s * 0.25;
        ctx.beginPath();
        ctx.moveTo(-s * 0.16, -s * 1.1);
        ctx.quadraticCurveTo(bend, 0, -s * 0.16, s * 1.1);
        ctx.lineTo(s * 0.16, s * 1.1);
        ctx.quadraticCurveTo(bend, 0, s * 0.16, -s * 1.1);
        ctx.closePath();
        ctx.fill();
      } else if (p.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, s * 0.42, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'foil') {
        const flip = Math.abs(Math.cos(p.rot * 1.4));
        ctx.globalAlpha = alpha * (0.4 + 0.6 * flip);
        ctx.fillRect(-s * 0.5, -s * 0.5, s * (0.25 + 0.75 * flip), s);
      } else {
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
          const px = Math.cos(a) * s * 0.9;
          const py = Math.sin(a) * s * 0.9;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    };

    let raf = 0;
    const loop = () => {
      ctx.clearRect(0, 0, W, H);
      const now = performance.now();
      if (now < until && !reduced) {
        if (Math.random() < 0.75) add(Math.random() * W, -12, (Math.random() - 0.5) * 2, 1.6 + Math.random() * 2.6, 250);
        if (Math.random() < 0.6) {
          const left = Math.random() < 0.5;
          add(
            left ? Math.random() * W * 0.12 : W - Math.random() * W * 0.12,
            H + 10,
            left ? 1.4 + Math.random() * 2.8 : -(1.4 + Math.random() * 2.8),
            -(7 + Math.random() * 5),
            200
          );
        }
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life++;
        p.vy += 0.17;
        p.vx *= p.drag;
        p.vy *= 0.997;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        if (p.life > p.max || p.y > H + 50) {
          parts.splice(i, 1);
          continue;
        }
        const t = p.life / p.max;
        drawOne(p, t < 0.74 ? 1 : 1 - (t - 0.74) / 0.26);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      celebrateRef.current = null;
    };
  }, []);

  /* ============ منطق القص ============ */
  const startCut = (openLink = true) => {
    if (busyRef.current || opened) {
      if (opened && openLink) window.open(DISCORD_URL, '_blank', 'noopener,noreferrer');
      return;
    }
    busyRef.current = true;
    setProgress(100);
    progressRef.current = 100;
    setFlash(true);
    celebrateRef.current?.();
    setCutting(true);
    window.setTimeout(() => setFlash(false), 620);
    window.setTimeout(() => {
      setCutting(false);
      setOpened(true);
      if (openLink) window.open(DISCORD_URL, '_blank', 'noopener,noreferrer');
    }, 900);
  };

  const reset = () => {
    busyRef.current = false;
    setOpened(false);
    setCutting(false);
    setProgress(0);
    progressRef.current = 0;
  };

  const pctFromX = (clientX: number) => {
    const el = rigRef.current;
    if (!el) return 0;
    const r = el.getBoundingClientRect();
    const edge = r.left + r.width * 0.11;
    const mid = r.left + r.width * 0.5;
    return Math.max(0, Math.min(100, ((clientX - edge) / (mid - edge)) * 100));
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (opened || busyRef.current) return;
    draggingRef.current = true;
    movedRef.current = false;
    setDragging(true);
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* تجاهل المتصفحات التي ترفض الالتقاط */
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || opened || busyRef.current) return;
    const p = pctFromX(e.clientX);
    if (p > 4) movedRef.current = true;
    progressRef.current = p;
    setProgress(p);
    if (p >= 92) {
      draggingRef.current = false;
      setDragging(false);
      startCut(true);
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setDragging(false);
    const p = progressRef.current;
    if (!movedRef.current) {
      // نقرة مباشرة = قص فوري
      startCut(true);
      return;
    }
    if (p >= 68) startCut(true);
    else if (p > 6) {
      progressRef.current = 0;
      setProgress(0);
    }
    void e;
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (opened || busyRef.current) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      startCut(true);
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const dir = e.key === 'ArrowRight' ? 8 : -8;
      const next = Math.max(0, Math.min(100, progressRef.current + dir));
      progressRef.current = next;
      setProgress(next);
      if (next >= 100) startCut(true);
    }
  };

  const bladeLeft = 11 + (progress / 100) * 39; // من 11% إلى 50%
  const heat = Math.min(1, progress / 100);
  const nearCut = progress >= 68;

  const bodyStyle = useMemo(
    () =>
      ({
        '--hp': `${bladeLeft}%`,
        '--heat': heat,
      }) as React.CSSProperties,
    [bladeLeft, heat]
  );

  return (
    <div className="relative rounded-[30px] p-[1.5px] bg-gradient-to-br from-white/55 via-[#5865F2]/50 to-crimson/65 shadow-[0_32px_90px_-20px_rgba(0,0,0,0.85)]">
      {/* Ambient glows */}
      <div
        className="absolute -top-10 right-8 w-72 h-72 rounded-full pointer-events-none animate-aurora"
        aria-hidden="true"
        style={{ background: 'radial-gradient(circle, rgba(88,101,242,0.22) 0%, transparent 68%)' }}
      />
      <div
        className="absolute -bottom-10 left-8 w-72 h-72 rounded-full pointer-events-none animate-aurora"
        aria-hidden="true"
        style={{ animationDelay: '-5s', background: 'radial-gradient(circle, rgba(220,38,38,0.2) 0%, transparent 68%)' }}
      />

      <div className="relative rounded-[28.5px] bg-wine-950 overflow-hidden">
        {/* Animated Server Banner */}
        <div className="relative h-44 sm:h-56 md:h-64 overflow-hidden bg-wine-900">
          <img
            src={SERVER_BANNER}
            alt={`${meta.name} banner`}
            className="w-full h-full object-cover opacity-80 scale-[1.03]"
            loading="lazy"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-wine-950 via-wine-950/45 to-black/30" />
          <div className="absolute inset-0 bg-gradient-to-r from-wine-950/70 via-transparent to-wine-950/70" />

          <div className="absolute top-4 start-4 end-4 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/70 backdrop-blur-md border border-crimson/55 text-[11px] font-black text-white shadow-[0_0_24px_rgba(220,38,38,0.4)]">
              <span className="w-2 h-2 rounded-full bg-crimson animate-pulse shadow-[0_0_10px_#DC2626]" />
              {ar ? 'افتتاح السيرفر اليوم 🎉' : 'GRAND OPENING TODAY 🎉'}
            </span>
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/65 backdrop-blur-md border border-white/15 text-[10px] font-black text-white/75" dir="ltr">
              <span className="text-[#5865F2]">ID</span>
              {SERVER_ID}
            </span>
          </div>
        </div>

        {/* Server Profile + Live Counters */}
        <div className="relative px-5 sm:px-8 pb-7 -mt-14 sm:-mt-16">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
            <div className="flex items-end gap-4 sm:gap-5">
              <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-[26px] p-[2.5px] bg-gradient-to-br from-white via-[#5865F2] to-crimson shadow-[0_0_40px_rgba(88,101,242,0.45)] shrink-0">
                <img
                  src={SERVER_ICON}
                  alt={meta.name}
                  className="w-full h-full rounded-[23.5px] object-cover bg-wine-950"
                />
                <span className="absolute -bottom-1.5 -end-1.5 w-8 h-8 rounded-xl bg-[#5865F2] border-2 border-wine-950 flex items-center justify-center shadow-lg">
                  <DiscordIcon className="w-4 h-4 text-white" />
                </span>
              </div>
              <div className="pb-1 min-w-0">
                <p className="text-[10px] font-black tracking-[0.26em] uppercase text-[#8ea1ff]">
                  {ar ? 'مجتمع موسكو الرسمي' : 'OFFICIAL DISCORD SERVER'}
                </p>
                <h3 className="text-2xl sm:text-3xl md:text-4xl font-black text-white tracking-tight mt-0.5 truncate" dir="ltr">
                  {meta.name}
                </h3>
                <p className="text-xs sm:text-sm text-white/55 font-medium mt-1">
                  {ar ? 'سيرفر التجمع، السوالف، والفعاليات اليومية — الافتتاح الرسمي اليوم!' : 'Community hangout, stream alerts & live events — opening today!'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-center min-w-[92px]">
                <p className="font-gaming text-xl sm:text-2xl font-bold text-white leading-none" dir="ltr">
                  {meta.members.toLocaleString('en-US')}
                </p>
                <p className="text-[10px] font-bold text-white/45 mt-1">{ar ? 'عضو' : 'Members'}</p>
              </div>
              <div className="rounded-2xl border border-emerald-400/25 bg-emerald-400/[0.06] px-4 py-2.5 text-center min-w-[92px]">
                <p className="inline-flex items-center justify-center gap-1.5 font-gaming text-xl sm:text-2xl font-bold text-emerald-300 leading-none" dir="ltr">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  {meta.online.toLocaleString('en-US')}
                </p>
                <p className="text-[10px] font-bold text-emerald-200/60 mt-1">{ar ? 'متصل الآن' : 'Online'}</p>
              </div>
            </div>
          </div>

          {/* ================= مسرح القص ================= */}
          <div
            ref={stageRef}
            className={`oc-stage ${opened ? 'is-open' : ''} ${cutting ? 'is-cutting' : ''}`}
          >
            {/* إضاءة المسرح */}
            <span className="oc-lamp oc-lamp--l" aria-hidden="true" />
            <span className="oc-lamp oc-lamp--r" aria-hidden="true" />
            <span className="oc-halo" aria-hidden="true" />
            <span className="oc-floor" aria-hidden="true" />
            {DUST.map((d) => (
              <span
                key={d.id}
                className="oc-dust"
                aria-hidden="true"
                style={
                  {
                    left: `${d.left}%`,
                    bottom: `${d.bottom}%`,
                    width: d.size,
                    height: d.size,
                    animationDelay: `${d.delay}s`,
                    animationDuration: `${d.dur}s`,
                  } as React.CSSProperties
                }
              />
            ))}

            {/* مصابيح الإطار العلوي */}
            <div className="oc-bulbs" aria-hidden="true">
              {Array.from({ length: 14 }, (_, i) => (
                <span key={i} style={{ animationDelay: `${(i % 7) * 0.18}s` }} />
              ))}
            </div>

            <div className="oc-ray" aria-hidden="true" />
            <div className="oc-flash" aria-hidden="true" />
            <canvas ref={canvasRef} className="oc-canvas" aria-hidden="true" />

            {!opened ? (
              <div className="oc-body">
                <div className="oc-head">
                  <span className="oc-eyebrow">
                    <span className="oc-eyebrow-dot" />
                    {ar ? 'حفل الافتتاح الرسمي' : 'GRAND OPENING CEREMONY'}
                  </span>
                  <h4 className="oc-title">
                    {ar ? 'اقصّ الشريط… وادخل عالم Moscow' : 'Cut the Ribbon. Enter Moscow.'}
                  </h4>
                  <p className="oc-sub">
                    {ar
                      ? 'اسحب المقص إلى منتصف الشريط وأفلته — أو انقر المقص مباشرة للدخول'
                      : 'Drag the scissors to the middle and release — or tap them to enter'}
                  </p>
                </div>

                {/* المسرح ثلاثي الأبعاد */}
                <div
                  className={`oc-rig ${dragging ? 'is-dragging' : ''}`}
                  ref={rigRef}
                  role="button"
                  tabIndex={0}
                  aria-label={ar ? 'اسحب المقص لقص شريط الافتتاح' : 'Drag the scissors to cut the ribbon'}
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                  onKeyDown={onKeyDown}
                  style={bodyStyle}
                >
                  <span className="oc-post oc-post--l" aria-hidden="true" />
                  <span className="oc-post oc-post--r" aria-hidden="true" />

                  <div className="oc-ribbon" aria-hidden="true">
                    <div className="oc-half oc-half--l">
                      <span className="oc-tape" />
                      <span className="oc-tape-shine" />
                      <span className="oc-emboss">MOSCOW</span>
                      <span className="oc-clasp" />
                    </div>
                    <div className="oc-half oc-half--r">
                      <span className="oc-tape" />
                      <span className="oc-tape-shine" />
                      <span className="oc-emboss">DISCORD</span>
                      <span className="oc-clasp" />
                    </div>
                  </div>

                  <span className="oc-seam" aria-hidden="true" />
                  <span className="oc-reflection" aria-hidden="true" />

                  {cutting && (
                    <div className="oc-sparks" aria-hidden="true">
                      {SPARKS.map((s) => (
                        <span
                          key={s.id}
                          className="oc-spark"
                          style={
                            {
                              '--tx': s.tx,
                              '--ty': s.ty,
                              width: s.size,
                              height: s.size,
                              background: s.color,
                              boxShadow: `0 0 16px ${s.color}`,
                              animationDelay: `${s.delay}ms`,
                            } as React.CSSProperties
                          }
                        />
                      ))}
                      <span className="oc-shock" />
                      <span className="oc-shock oc-shock--2" />
                    </div>
                  )}

                  {/* المقص */}
                  <div className={`oc-blade ${dragging ? 'is-grab' : ''} ${nearCut ? 'is-hot' : ''}`}>
                    <span className="oc-blade-aura" aria-hidden="true" />
                    <svg className="oc-blade-svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">
                      <defs>
                        <linearGradient id="ocSteel" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0" stopColor="#ffffff" />
                          <stop offset="0.38" stopColor="#e4edf9" />
                          <stop offset="0.72" stopColor="#a9b8cc" />
                          <stop offset="1" stopColor="#5d6a7c" />
                        </linearGradient>
                        <linearGradient id="ocCarbon" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0" stopColor="#3d4250" />
                          <stop offset="0.52" stopColor="#14161c" />
                          <stop offset="1" stopColor="#04050a" />
                        </linearGradient>
                        <filter id="ocDrop" x="-40%" y="-40%" width="180%" height="180%">
                          <feDropShadow dx="0" dy="3" stdDeviation="2.6" floodColor="#000000" floodOpacity="0.7" />
                        </filter>
                      </defs>
                      <g filter="url(#ocDrop)">
                        {/* حلقات المقبض: كربون أسود بحد كروم */}
                        <ellipse cx="16" cy="18.5" rx="8" ry="6.2" transform="rotate(-22 16 18.5)" stroke="url(#ocCarbon)" strokeWidth="5.6" />
                        <ellipse cx="16" cy="18.5" rx="8" ry="6.2" transform="rotate(-22 16 18.5)" stroke="#94a2b6" strokeWidth="0.9" opacity="0.55" />
                        <ellipse cx="16" cy="45.5" rx="8" ry="6.2" transform="rotate(22 16 45.5)" stroke="url(#ocCarbon)" strokeWidth="5.6" />
                        <ellipse cx="16" cy="45.5" rx="8" ry="6.2" transform="rotate(22 16 45.5)" stroke="#94a2b6" strokeWidth="0.9" opacity="0.55" />
                        {/* أذرع كروم */}
                        <path d="M22 22.5 L32.5 30" stroke="url(#ocSteel)" strokeWidth="4.4" strokeLinecap="round" />
                        <path d="M22 41.5 L32.5 34" stroke="url(#ocSteel)" strokeWidth="4.4" strokeLinecap="round" />
                        {/* النصلان */}
                        <path d="M32 29.2 L58 14 L59.4 17.2 L33.6 33.2 Z" fill="url(#ocSteel)" />
                        <path d="M32 34.8 L58 50 L59.4 46.8 L33.6 30.8 Z" fill="url(#ocSteel)" />
                        {/* ظهر النصل داكن للتضاد */}
                        <path d="M32 29.2 L58 14 L58.8 15.6 L32.8 30.6 Z" fill="#080a0f" opacity="0.6" />
                        <path d="M32 34.8 L58 50 L58.8 48.4 L32.8 33.4 Z" fill="#080a0f" opacity="0.6" />
                        {/* حد القص اللامع */}
                        <path d="M34 32.1 L58.6 15.6" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" opacity="0.95" />
                        <path d="M34 31.9 L58.6 48.4" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" opacity="0.95" />
                        {/* المسمار */}
                        <circle cx="32.6" cy="32" r="3.2" fill="#DC2626" stroke="#F4F8FF" strokeWidth="1.1" />
                        <circle cx="31.5" cy="31" r="0.85" fill="#ffffff" opacity="0.95" />
                      </g>
                    </svg>
                    <span className="oc-blade-hint" aria-hidden="true">
                      {ar ? 'امسك' : 'GRAB'}
                    </span>
                  </div>

                  <span className="oc-meter" aria-hidden="true">
                    <span className="oc-meter-fill" />
                  </span>
                </div>

                <p className={`oc-hint ${dragging ? 'is-drag' : ''} ${nearCut ? 'is-near' : ''}`}>
                  {nearCut
                    ? ar
                      ? 'أفلت الآن — الشريط على وشك الانفتاح ✂️'
                      : 'Release now — almost there ✂️'
                    : dragging
                    ? ar
                      ? 'كمّل… قرّب المقص للمنتصف ✂️'
                      : 'Keep going… reach the middle ✂️'
                    : ar
                    ? 'اسحب المقص بيدك — أو انقر عليه ✂️'
                    : 'Drag the scissors — or just tap them ✂️'}
                </p>
              </div>
            ) : (
              <div className="oc-unlocked">
                <div className="oc-seal" aria-hidden="true">
                  <span className="oc-seal-rays" />
                  <span className="oc-seal-ring" />
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <div className="oc-unlocked-copy">
                  <p className="oc-unlocked-eyebrow" dir="ltr">
                    RIBBON CUT · ACCESS GRANTED
                  </p>
                  <h4 className="oc-unlocked-title">
                    {ar ? 'تم قصّ الشريط بنجاح — أهلاً بك في Moscow!' : 'Ribbon Cut — Welcome to Moscow!'}
                  </h4>
                  <p className="oc-unlocked-sub" dir="ltr">
                    discord.gg/moscoww
                  </p>
                </div>
                <div className="oc-unlocked-actions">
                  <a
                    href={DISCORD_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="oc-join"
                  >
                    <DiscordIcon className="w-5 h-5" />
                    <span>{ar ? 'دخول السيرفر الآن' : 'Join Discord Now'}</span>
                    <span className="oc-join-shine" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={reset}
                    title={ar ? 'إعادة الاحتفال' : 'Replay ceremony'}
                    className="oc-replay"
                    aria-label={ar ? 'إعادة الاحتفال' : 'Replay ceremony'}
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  </button>
                </div>
              </div>
            )}

            {flash && <span className="oc-bang" aria-hidden="true" />}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DiscordOpening;
