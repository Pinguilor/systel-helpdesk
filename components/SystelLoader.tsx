'use client';

import React, { useState, useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { isHalloween, isChristmas } from '@/lib/theme';
import { HalloweenLoaderContent } from '@/components/theme/HalloweenLoader';
import { ChristmasLoaderContent } from '@/components/theme/ChristmasLoader';

export interface SystelLoaderProps {
  fullScreen?: boolean;
  text?: string;
}

export const SystelLoader: React.FC<SystelLoaderProps> = ({
  fullScreen = false,
  text,
}) => {
  const [mounted, setMounted] = useState(false);
  const uid = useId().replace(/:/g, '');

  useEffect(() => {
    setMounted(true);
  }, []);

  const content = isHalloween ? (
    <HalloweenLoaderContent text={text} fullScreen={fullScreen} />
  ) : isChristmas ? (
    <ChristmasLoaderContent text={text} fullScreen={fullScreen} />
  ) : (
    <div
      className="flex flex-col items-center justify-center gap-6 animate-in fade-in zoom-in-95 duration-300 select-none"
      role="status"
      aria-label={text || 'Cargando'}
    >
      <style>{`
        @keyframes ${uid}-line {
          0%   { stroke-dashoffset: 68; opacity: 0.14; }
          45%  { opacity: 1; }
          100% { stroke-dashoffset: 0; opacity: 0.14; }
        }
        @keyframes ${uid}-diamond {
          0%, 100% { opacity: 0.35; transform: scale(0.84); }
          40%      { opacity: 1;    transform: scale(1.16); }
        }
        @keyframes ${uid}-sweep {
          0%   { transform: translateX(-110%); }
          50%  { transform: translateX(95%); }
          100% { transform: translateX(225%); }
        }
        @keyframes ${uid}-aura {
          0%, 100% { opacity: 0.42; transform: scaleX(0.92); }
          50%      { opacity: 0.85; transform: scaleX(1.08); }
        }
        .${uid}-l1 { stroke-dasharray: 22 46; animation: ${uid}-line 1.5s ease-in-out 0s infinite; }
        .${uid}-l2 { stroke-dasharray: 22 46; animation: ${uid}-line 1.5s ease-in-out 0.22s infinite; }
        .${uid}-l3 { stroke-dasharray: 22 46; animation: ${uid}-line 1.5s ease-in-out 0.44s infinite; }
        .${uid}-d1 { transform-box: fill-box; transform-origin: center; animation: ${uid}-diamond 1.5s ease-in-out 0s infinite; }
        .${uid}-d2 { transform-box: fill-box; transform-origin: center; animation: ${uid}-diamond 1.5s ease-in-out 0.22s infinite; }
        .${uid}-d3 { transform-box: fill-box; transform-origin: center; animation: ${uid}-diamond 1.5s ease-in-out 0.44s infinite; }
        .${uid}-beam { animation: ${uid}-sweep 1.5s cubic-bezier(0.4, 0, 0.2, 1) infinite; }
        .${uid}-aura { animation: ${uid}-aura 2.4s ease-in-out infinite; }
      `}</style>

      {/* 1. Pulso de Fibra: 3 trazos escalonados con nodos rombo (◆───) */}
      <div className="relative flex items-center justify-center">
        {fullScreen && (
          <div
            className={`${uid}-aura absolute -inset-x-10 -inset-y-4 rounded-full blur-2xl pointer-events-none`}
            style={{
              background:
                'linear-gradient(90deg, rgba(14,49,135,0.45), rgba(59,130,246,0.35), rgba(220,38,38,0.35))',
            }}
          />
        )}

        <svg
          width={fullScreen ? 116 : 88}
          height={fullScreen ? 52 : 40}
          viewBox="0 0 96 44"
          className="relative overflow-visible"
        >
          <defs>
            <linearGradient id={`${uid}-g-blue`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#2563eb" />
              <stop offset="100%" stopColor={fullScreen ? '#93c5fd' : '#3b82f6'} />
            </linearGradient>
            <linearGradient id={`${uid}-g-mid`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={fullScreen ? '#e0f2fe' : '#0e3187'} />
              <stop offset="100%" stopColor={fullScreen ? '#ffffff' : '#1d4ed8'} />
            </linearGradient>
            <linearGradient id={`${uid}-g-red`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#dc2626" />
              <stop offset="100%" stopColor={fullScreen ? '#f87171' : '#ef4444'} />
            </linearGradient>
            <filter id={`${uid}-glow`} x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="1.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Trazo 1 — Azul eléctrico */}
          <line
            x1="14" y1="9" x2="78" y2="9"
            stroke={fullScreen ? 'rgba(255,255,255,0.10)' : 'rgba(15,23,42,0.10)'}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <line
            x1="14" y1="9" x2="78" y2="9"
            stroke={`url(#${uid}-g-blue)`}
            strokeWidth="2.4"
            strokeLinecap="round"
            pathLength="68"
            className={`${uid}-l1`}
            filter={fullScreen ? `url(#${uid}-glow)` : undefined}
          />
          <polygon
            points="8,9 12,5.4 16,9 12,12.6"
            fill={fullScreen ? '#60a5fa' : '#2563eb'}
            className={`${uid}-d1`}
          />

          {/* Trazo 2 — Blanco luminoso (negro) / Azul marino (claro) */}
          <line
            x1="22" y1="22" x2="86" y2="22"
            stroke={fullScreen ? 'rgba(255,255,255,0.10)' : 'rgba(15,23,42,0.10)'}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <line
            x1="22" y1="22" x2="86" y2="22"
            stroke={`url(#${uid}-g-mid)`}
            strokeWidth="2.4"
            strokeLinecap="round"
            pathLength="68"
            className={`${uid}-l2`}
            filter={fullScreen ? `url(#${uid}-glow)` : undefined}
          />
          <polygon
            points="16,22 20,18.4 24,22 20,25.6"
            fill={fullScreen ? '#ffffff' : '#0e3187'}
            className={`${uid}-d2`}
          />

          {/* Trazo 3 — Rojo carmesí */}
          <line
            x1="30" y1="35" x2="92" y2="35"
            stroke={fullScreen ? 'rgba(255,255,255,0.10)' : 'rgba(15,23,42,0.10)'}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <line
            x1="30" y1="35" x2="92" y2="35"
            stroke={`url(#${uid}-g-red)`}
            strokeWidth="2.4"
            strokeLinecap="round"
            pathLength="68"
            className={`${uid}-l3`}
            filter={fullScreen ? `url(#${uid}-glow)` : undefined}
          />
          <polygon
            points="24,35 28,31.4 32,35 28,38.6"
            fill="#ef4444"
            className={`${uid}-d3`}
          />
        </svg>
      </div>

      {/* 2. Barra Horizonte tricolor con aura y reflejo OLED en vidrio negro */}
      <div className="flex flex-col items-center gap-3">
        <div className="relative flex flex-col items-center">
          {fullScreen && (
            <div
              className={`${uid}-aura absolute -inset-x-4 -top-2 h-7 rounded-full blur-2xl pointer-events-none`}
              style={{
                background:
                  'linear-gradient(90deg, rgba(14,49,135,0.55), rgba(59,130,246,0.5), rgba(220,38,38,0.45))',
              }}
            />
          )}

          {/* Haz principal */}
          <div
            className={`relative rounded-full overflow-hidden ${
              fullScreen ? 'w-52 h-[3.5px] bg-white/[0.09]' : 'w-32 h-[2.5px] bg-slate-200'
            }`}
          >
            <div
              className={`${uid}-beam h-full w-3/5 rounded-full`}
              style={{
                background: fullScreen
                  ? 'linear-gradient(90deg, transparent 0%, #0e3187 18%, #3b82f6 52%, #e0f2fe 72%, #dc2626 92%, transparent 100%)'
                  : 'linear-gradient(90deg, transparent 0%, #0e3187 20%, #3b82f6 55%, #dc2626 90%, transparent 100%)',
                boxShadow: fullScreen
                  ? '0 0 18px rgba(59,130,246,0.75), 0 0 10px rgba(220,38,38,0.55)'
                  : 'none',
              }}
            />
          </div>

          {/* Reflejo difuso debajo de la barra (solo sobre negro puro) */}
          {fullScreen && (
            <div className="w-52 h-2.5 mt-1 rounded-full overflow-hidden opacity-45 blur-[4px] pointer-events-none">
              <div
                className={`${uid}-beam h-full w-3/5 rounded-full`}
                style={{
                  background:
                    'linear-gradient(90deg, transparent 0%, #0e3187 20%, #3b82f6 55%, #dc2626 90%, transparent 100%)',
                }}
              />
            </div>
          )}
        </div>

        {/* Texto contextual solo cuando un componente inline lo pide */}
        {text && (
          <span
            className={`text-[11px] font-semibold tracking-[0.2em] uppercase ${
              fullScreen ? 'text-zinc-400' : 'text-slate-500'
            }`}
          >
            {text}
          </span>
        )}
      </div>
    </div>
  );

  if (fullScreen) {
    const loader = (
      <div
        className={`fixed inset-0 z-[999999] flex items-center justify-center border-transparent transition-all ${
          isHalloween
            ? 'hwk-backdrop'
            : isChristmas
              ? 'xmk-backdrop'
              : 'bg-black'
        }`}
      >
        {content}
      </div>
    );

    if (mounted && typeof document !== 'undefined') {
      return createPortal(loader, document.body);
    }

    return loader;
  }

  return (
    <div className="flex items-center justify-center w-full min-h-[260px] h-full p-8 bg-transparent">
      {content}
    </div>
  );
};

export default SystelLoader;
