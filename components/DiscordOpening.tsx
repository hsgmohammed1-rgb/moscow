import React, { useEffect, useRef, useState } from 'react';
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

const SPARKS = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2;
  const dist = 64 + (i % 3) * 34;
  return {
    id: i,
    tx: `${Math.round(Math.cos(angle) * dist)}px`,
    ty: `${Math.round(Math.sin(angle) * dist)}px`,
    scar: i % 3 === 0,
    blurple: i % 3 === 1,
    size: 4 + (i % 3) * 2,
  };
});

export const DiscordOpening: React.FC<{ lang: Language }> = ({ lang }) => {
  const ar = lang === 'ar';
  const [meta, setMeta] = useState<DiscordInviteMeta>({
    name: 'Moscow community',
    members: 39,
    online: 16,
  });
  const [cutting, setCutting] = useState(false);
  const [opened, setOpened] = useState(false);
  const [dragProgress, setDragProgress] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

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

  const triggerCut = (openLink = true) => {
    if (cutting || opened) {
      if (opened && openLink) window.open(DISCORD_URL, '_blank', 'noopener,noreferrer');
      return;
    }
    setDragProgress(100);
    setCutting(true);
    window.setTimeout(() => {
      setCutting(false);
      setOpened(true);
      if (openLink) {
        window.open(DISCORD_URL, '_blank', 'noopener,noreferrer');
      }
    }, 680);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (opened || cutting) return;
    draggingRef.current = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!draggingRef.current || opened || cutting || !trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const raw = ((e.clientX - rect.left) / rect.width) * 100;
    const pct = Math.max(0, Math.min(100, ar ? 100 - raw : raw));
    setDragProgress(pct);
    if (pct >= 62) {
      draggingRef.current = false;
      triggerCut(true);
    }
  };

  const onPointerUp = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (dragProgress < 25) {
      // Single click / tap also snips cleanly!
      triggerCut(true);
    } else if (!opened && !cutting) {
      setDragProgress(0);
    }
  };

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
            className="w-full h-full object-cover opacity-80 scale-[1.03] transition-transform duration-700"
            loading="lazy"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-wine-950 via-wine-950/45 to-black/30" />
          <div className="absolute inset-0 bg-gradient-to-r from-wine-950/70 via-transparent to-wine-950/70" />

          {/* Grand Opening pill */}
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

          {/* ===== INTERACTIVE RIBBON & SCISSOR CEREMONY ===== */}
          <div className="mt-7 relative rounded-[24px] border border-white/10 bg-gradient-to-b from-white/[0.04] to-black/70 p-5 sm:p-7 overflow-hidden">
            {/* Spark burst on snip */}
            {(cutting || opened) && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-30" aria-hidden="true">
                {SPARKS.map((sp) => (
                  <span
                    key={sp.id}
                    className="scissor-spark"
                    style={
                      {
                        '--tx': sp.tx,
                        '--ty': sp.ty,
                        width: sp.size,
                        height: sp.size,
                        background: sp.scar ? '#DC2626' : sp.blurple ? '#5865F2' : '#FFFFFF',
                        boxShadow: `0 0 12px ${sp.scar ? '#DC2626' : sp.blurple ? '#5865F2' : '#FFFFFF'}`,
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>
            )}

            {!opened ? (
              <div className="relative z-10 flex flex-col items-center text-center gap-5">
                <div className="space-y-1">
                  <p className="text-[10px] font-black tracking-[0.28em] uppercase text-crimson-soft">
                    {ar ? 'قص الشريط لافتتاح السيرفر' : 'RIBBON CUTTING CEREMONY'}
                  </p>
                  <h4 className="text-lg sm:text-2xl font-black text-white">
                    {ar ? 'امسك المقص وافتح الدسكورد' : 'Grab the Scissors & Open Discord'}
                  </h4>
                  <p className="text-xs text-white/45 font-medium">
                    {ar ? 'اضغط أو اسحب المقص لقص شريط الافتتاح والدخول مباشرة' : 'Click or drag the scissors to cut the opening ribbon'}
                  </p>
                </div>

                {/* Ribbon Track */}
                <div
                  ref={trackRef}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  className="relative w-full max-w-2xl h-20 flex items-center justify-center select-none touch-none"
                >
                  {/* Left half of ceremonial ribbon */}
                  <div
                    className={`ribbon-half ribbon-left ${cutting ? 'is-cut' : ''}`}
                    style={{
                      background:
                        'linear-gradient(180deg, #ef4444 0%, #dc2626 45%, #7f1d1d 100%)',
                    }}
                  >
                    <span className="ribbon-trim" />
                    <span className="hidden sm:inline text-[10px] font-black tracking-[0.25em] text-white/85 uppercase" dir="ltr">
                      MOSCOW DISCORD
                    </span>
                  </div>

                  {/* Right half of ceremonial ribbon */}
                  <div
                    className={`ribbon-half ribbon-right ${cutting ? 'is-cut' : ''}`}
                    style={{
                      background:
                        'linear-gradient(180deg, #ef4444 0%, #dc2626 45%, #7f1d1d 100%)',
                    }}
                  >
                    <span className="ribbon-trim" />
                    <span className="hidden sm:inline text-[10px] font-black tracking-[0.25em] text-white/85 uppercase" dir="ltr">
                      GRAND OPENING
                    </span>
                  </div>

                  {/* Animated Scissors Handle */}
                  <button
                    type="button"
                    onPointerDown={onPointerDown}
                    onClick={() => triggerCut(true)}
                    className={`scissor-btn group relative z-20 flex items-center gap-3 px-6 py-3.5 rounded-2xl border border-white/55 text-wine-950 font-black text-sm sm:text-base shadow-[0_0_40px_rgba(226,232,240,0.45)] transition-transform duration-300 hover:scale-105 active:scale-95 ${
                      cutting ? 'is-snipping' : ''
                    }`}
                    style={{
                      background: 'linear-gradient(145deg, #FFFFFF 0%, #E2E8F0 55%, #94A3B8 100%)',
                    }}
                    aria-label={ar ? 'امسك المقص وافتح الدسكورد' : 'Grab the Scissors & Open Discord'}
                  >
                    <span className="scissor-ring" aria-hidden="true" />
                    {/* Custom animated SVG Scissors */}
                    <svg className="scissor-svg w-7 h-7 shrink-0 text-wine-950" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                      <g className="blade-top">
                        <circle cx="6" cy="6" r="3" />
                        <path d="M8.12 8.12L20 19" />
                      </g>
                      <g className="blade-bottom">
                        <circle cx="6" cy="18" r="3" />
                        <path d="M8.12 15.88L20 5" />
                      </g>
                    </svg>
                    <span>{ar ? 'امسك المقص وافتح الدسكورد' : 'Grab the Scissors & Open Discord'}</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Unlocked VIP Discord Entry after cutting ribbon */
              <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-4 animate-fade-in-up">
                <div className="flex items-center gap-3.5 text-center sm:text-start">
                  <div className="w-12 h-12 rounded-2xl bg-[#5865F2]/20 border border-[#5865F2]/60 flex items-center justify-center text-[#99aaff] shadow-[0_0_24px_rgba(88,101,242,0.45)] shrink-0">
                    <DiscordIcon className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-sm sm:text-base font-black text-white">
                      {ar ? 'تم قص الشريط بنجاح — أهلاً بك في سيرفر Moscow!' : 'Ribbon Cut — Welcome to Moscow Community!'}
                    </p>
                    <p className="text-xs text-white/50 font-bold mt-0.5" dir="ltr">
                      discord.gg/moscoww
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 w-full sm:w-auto">
                  <a
                    href={DISCORD_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-arena flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-[#5865F2] hover:bg-[#4752C4] text-white font-black text-sm shadow-[0_12px_30px_-8px_rgba(88,101,242,0.75)]"
                  >
                    <DiscordIcon className="w-5 h-5" />
                    {ar ? 'دخول السيرفر الآن' : 'Join Discord Now'}
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setOpened(false);
                      setDragProgress(0);
                    }}
                    title={ar ? 'إعادة قص الشريط' : 'Replay ceremony'}
                    className="w-11 h-11 rounded-2xl bg-white/[0.06] border border-white/10 text-white/60 hover:text-white flex items-center justify-center transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DiscordOpening;
