'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';

/* Reloader de temporada (Navidad — "Operación Gruñón") para LoopLoader.
   - fullScreen: ciclorama verde eléctrico idéntico al login, con el brazo peludo
     sosteniendo la tarjeta de carga sobre la bandeja esmeralda, ojos pícaros,
     infinito Loop en verde neón + carmesí y frases sarcásticas rotativas.
   - inline: versión compacta y nítida para cargar tablas/tarjetas del dashboard. */

const QUIPS = [
    'Robando tus tickets… es broma.',
    'Cargando sin espíritu navideño…',
    'Calentando el SLA de diciembre…',
    'Ya va, ya va… cero abrazos.',
];

const INFINITY_PATH =
    'M 25 45 C 13.954 45 5 36.046 5 25 C 5 13.954 13.954 5 25 5 C 34.2 5 42 11 46 19 L 54 31 C 58 39 65.8 45 75 45 C 86.046 45 95 36.046 95 25 C 95 13.954 86.046 5 75 5 C 65.8 5 58 11 54 19 L 46 31 C 42 39 34.2 45 25 45 Z';

function GrinchMiniEyes({ dark = false }: { dark?: boolean }) {
    return (
        <svg viewBox="0 0 140 44" className="xmk-eyes" aria-hidden="true">
            <defs>
                <radialGradient id="xmk-eye-iris" cx="45%" cy="40%" r="60%">
                    <stop offset="0%" stopColor="#f5ff7a" />
                    <stop offset="55%" stopColor="#9ef92a" />
                    <stop offset="100%" stopColor="#2ca600" />
                </radialGradient>
            </defs>
            {/* Cejas afiladas */}
            <path d="M10 9 Q36 12 62 19" stroke={dark ? '#0c1506' : '#0e1908'} strokeWidth="4.5" strokeLinecap="round" fill="none" />
            <path d="M130 9 Q104 12 78 19" stroke={dark ? '#0c1506' : '#0e1908'} strokeWidth="4.5" strokeLinecap="round" fill="none" />
            {/* Ojos con parpadeo periódico */}
            <g className="xmk-eye-blink">
                <path d="M12 26 Q36 10 62 26 Q36 40 12 26 Z" fill="url(#xmk-eye-iris)" stroke="#0e1908" strokeWidth="2.4" />
                <ellipse cx="38" cy="25" rx="5.5" ry="7.2" fill="#0c1506" className="xmk-pupil" />
                <circle cx="35.5" cy="22.5" r="2" fill="#ffffff" />

                <path d="M78 26 Q104 10 128 26 Q104 40 78 26 Z" fill="url(#xmk-eye-iris)" stroke="#0e1908" strokeWidth="2.4" />
                <ellipse cx="102" cy="25" rx="5.5" ry="7.2" fill="#0c1506" className="xmk-pupil" />
                <circle cx="99.5" cy="22.5" r="2" fill="#ffffff" />
            </g>
        </svg>
    );
}

function GrinchLoopSvg({ compact = false }: { compact?: boolean }) {
    return (
        <div className={`relative flex items-center justify-center ${compact ? 'w-24 h-12' : 'w-32 h-16'}`}>
            <svg className="w-full h-full overflow-visible" viewBox="0 0 100 50" aria-hidden="true">
                <defs>
                    <linearGradient id="xmk-loop-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#1c8b00" />
                        <stop offset="50%" stopColor="#90f226" />
                        <stop offset="100%" stopColor="#26a900" />
                    </linearGradient>
                    <filter id="xmk-loop-glow" x="-40%" y="-40%" width="180%" height="180%">
                        <feGaussianBlur stdDeviation="2.2" result="blur" />
                        <feMerge>
                            <feMergeNode in="blur" />
                            <feMergeNode in="SourceGraphic" />
                        </feMerge>
                    </filter>
                </defs>
                {/* Pista base con trazo editorial */}
                <path
                    d={INFINITY_PATH}
                    fill="none"
                    stroke="#dce8d6"
                    strokeWidth="7.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    pathLength="100"
                />
                {/* Flujo verde eléctrico principal */}
                <path
                    className="xmk-loop-main"
                    d={INFINITY_PATH}
                    fill="none"
                    stroke="url(#xmk-loop-grad)"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    pathLength="100"
                    filter="url(#xmk-loop-glow)"
                />
                {/* Destello carmesí navideño rápido */}
                <path
                    className="xmk-loop-accent"
                    d={INFINITY_PATH}
                    fill="none"
                    stroke="#dc1e2a"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    pathLength="100"
                />
            </svg>
        </div>
    );
}

export function ChristmasLoaderContent({ text, fullScreen }: { text?: string; fullScreen: boolean }) {
    const [quipIdx, setQuipIdx] = useState(0);

    useEffect(() => {
        const id = setInterval(() => {
            setQuipIdx((i) => (i + 1) % QUIPS.length);
        }, 1700);
        return () => clearInterval(id);
    }, []);

    const cleanLabel = text ? text.replace(/(\.{3}|…)\s*$/, '') : 'Cargando';

    /* ---- MODO INLINE (dentro de tablas/paneles del dashboard) ---- */
    if (!fullScreen) {
        return (
            <div className="xmk xmk--inline" role="status" aria-live="polite">
                <div className="xmk-inline-card">
                    <div className="xmk-inline-eyes">
                        <GrinchMiniEyes />
                    </div>
                    <GrinchLoopSvg compact />
                    <div className="mt-2.5 flex flex-col items-center gap-1">
                        <span className="xmk-inline-title gl-marker">
                            {cleanLabel}
                            <span className="xmk-dots" aria-hidden="true">
                                <i>.</i><i>.</i><i>.</i>
                            </span>
                        </span>
                        <span className="text-[11px] font-bold text-[#1c6b08]/80">
                            {QUIPS[quipIdx]}
                        </span>
                    </div>
                    <div className="xmk-bar-track mt-3" aria-hidden="true">
                        <span className="xmk-bar-fill" />
                    </div>
                </div>
            </div>
        );
    }

    /* ---- MODO FULLSCREEN (transición de estudio verde eléctrico + brazo peludo) ---- */
    return (
        <div className="xmk xmk--full" role="status" aria-live="polite">
            <div className="xmk-grain" aria-hidden="true" />

            {/* Garra superior asomándose traviesamente desde el techo */}
            <div className="xmk-top-paw" aria-hidden="true">
                <Image
                    src="/christmas/grinch-peek-hand.png"
                    alt=""
                    width={584}
                    height={674}
                    className="w-full h-auto block"
                    priority
                />
            </div>

            {/* Encabezado vandalizado flotando sobre la tarjeta */}
            <div className="relative z-10 flex flex-col items-center text-center px-4 mb-3 sm:mb-4">
                <div className="flex items-baseline gap-1.5 mb-2">
                    <span className="gl-marker text-4xl sm:text-5xl leading-none -rotate-10 inline-block text-[#0c1506]">
                        NO
                    </span>
                    <span className="gl-display text-xl sm:text-2xl font-extrabold text-white drop-shadow-[0_2px_10px_rgba(6,40,2,0.3)]">
                        me apures…
                    </span>
                </div>
                <GrinchMiniEyes dark />
            </div>

            {/* Escenario inferior: Tarjeta de carga apoyada sobre la bandeja y el brazo peludo */}
            <div className="xmk-tray-stage">
                <div className="xmk-card">
                    <span className="xmk-sticker gl-marker">OPERACIÓN GRUÑÓN</span>

                    <GrinchLoopSvg />

                    <p className="xmk-card-title gl-display">
                        {cleanLabel}
                        <span className="xmk-dots" aria-hidden="true">
                            <i>.</i><i>.</i><i>.</i>
                        </span>
                    </p>
                    <p className="xmk-card-quip gl-marker" key={quipIdx}>
                        {QUIPS[quipIdx]}
                    </p>

                    <div className="xmk-bar-track" aria-hidden="true">
                        <span className="xmk-bar-fill" />
                    </div>
                </div>

                {/* Sombra de contacto sobre la bandeja */}
                <div className="xmk-tray-shadow" aria-hidden="true" />

                {/* Brazo peludo real sosteniendo la bandeja desde el borde inferior */}
                <div className="xmk-tray-arm" aria-hidden="true">
                    <Image
                        src="/christmas/grinch-tray-arm.png"
                        alt=""
                        width={985}
                        height={472}
                        className="w-full h-auto block drop-shadow-[0_18px_28px_rgba(4,34,2,0.35)]"
                        priority
                    />
                </div>
            </div>
        </div>
    );
}
