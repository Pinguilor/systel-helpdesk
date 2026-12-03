'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { isChristmas } from '@/lib/theme';

/* Decoraciones de Navidad ("Operación Gruñón" — Campaña Verde Eléctrico).
   Coherentes con el login y el reloader: cristal translúcido para dejar brillar
   el globo 3D verde detrás, cordón "NO JALAR" en el navbar que activa el Modo
   Gruñón Nocturno (dark mode esmeralda real con garra bajando desde el techo),
   y el Gruñón vigilante interactivo sobre el panel de tickets con Easter egg
   de "robo de tickets" cada 5 toques. Con el tema apagado devuelven null. */

const GRINCH_DARK_KEY = 'systel_grinch_dark_v1';
const GRINCH_DARK_EVENT = 'systel-grinch-dark-change';

function subscribeGrinchDark(onStoreChange: () => void) {
    window.addEventListener(GRINCH_DARK_EVENT, onStoreChange);
    window.addEventListener('storage', onStoreChange);
    return () => {
        window.removeEventListener(GRINCH_DARK_EVENT, onStoreChange);
        window.removeEventListener('storage', onStoreChange);
    };
}

function getGrinchDarkSnapshot() {
    if (document.documentElement.getAttribute('data-grinch-dark') === 'true') return true;
    try {
        return window.localStorage.getItem(GRINCH_DARK_KEY) === '1';
    } catch {
        return false;
    }
}

function getGrinchDarkServerSnapshot() {
    return false;
}

/* Partículas festivas sutiles del estudio: posiciones deterministas (SSR = CSR). */
const MOTES = [
    { l: 4, s: 9, d: 26, delay: -3, o: 0.42, tone: 'lime' },
    { l: 11, s: 6, d: 31, delay: -18, o: 0.32, tone: 'white' },
    { l: 19, s: 10, d: 28, delay: -9, o: 0.38, tone: 'lime' },
    { l: 28, s: 7, d: 35, delay: -24, o: 0.3, tone: 'red' },
    { l: 37, s: 8, d: 30, delay: -14, o: 0.35, tone: 'lime' },
    { l: 46, s: 6, d: 37, delay: -31, o: 0.28, tone: 'white' },
    { l: 55, s: 10, d: 27, delay: -6, o: 0.4, tone: 'lime' },
    { l: 64, s: 7, d: 33, delay: -21, o: 0.32, tone: 'white' },
    { l: 73, s: 9, d: 29, delay: -11, o: 0.38, tone: 'lime' },
    { l: 82, s: 6, d: 36, delay: -28, o: 0.28, tone: 'red' },
    { l: 90, s: 10, d: 26, delay: -2, o: 0.4, tone: 'lime' },
    { l: 96, s: 7, d: 32, delay: -16, o: 0.34, tone: 'white' },
] as const;

const sparkShape = (
    <path
        d="M12 1.5 L14.4 9.6 L22.5 12 L14.4 14.4 L12 22.5 L9.6 14.4 L1.5 12 L9.6 9.6 Z"
        fill="currentColor"
    />
);

/** Motas/destellos sutiles verde-lima y festivos sobre la app (ocultos en /login). */
export function ChristmasBackdrop() {
    useEffect(() => {
        if (!isChristmas) return;
        try {
            if (window.localStorage.getItem(GRINCH_DARK_KEY) === '1') {
                document.documentElement.setAttribute('data-grinch-dark', 'true');
            }
        } catch {
            // noop en navegación privada estricta
        }
    }, []);

    if (!isChristmas) return null;
    return (
        <div className="xm-snow" aria-hidden="true">
            {MOTES.map((m, i) => (
                <span
                    key={i}
                    className={`xm-flake xm-flake--${m.tone}`}
                    style={{
                        left: `${m.l}%`,
                        width: m.s,
                        height: m.s,
                        opacity: m.o,
                        animationDuration: `${m.d}s, ${m.d / 4}s`,
                        animationDelay: `${m.delay}s, ${m.delay / 3}s`,
                    }}
                >
                    <svg viewBox="0 0 24 24">{sparkShape}</svg>
                </span>
            ))}
        </div>
    );
}

/** Guirnalda de luces campaña verde neón, carmesí y dorado bajo el navbar. */
export function ChristmasLights() {
    if (!isChristmas) return null;
    const bulb = (x: number, color: string) => (
        <>
            <rect x={x - 2} y="5.6" width="4" height="3" rx=".8" fill="#0e1908" />
            <ellipse cx={x} cy="12.6" rx="3.1" ry="4.2" fill={color} stroke="#0e1908" strokeWidth=".8" />
            <circle cx={x - 0.9} cy="11.2" r="0.9" fill="#ffffff" opacity=".7" />
        </>
    );
    return (
        <svg className="xm-lights" aria-hidden="true" preserveAspectRatio="none">
            <defs>
                <pattern id="xm-wire" width="120" height="20" patternUnits="userSpaceOnUse">
                    <path d="M0 3Q20 11 40 3Q60 11 80 3Q100 11 120 3" fill="none" stroke="#0e1908" strokeOpacity=".8" strokeWidth="1.4" />
                </pattern>
                <pattern id="xm-bulb-a" width="120" height="20" patternUnits="userSpaceOnUse">{bulb(20, '#a6ff3d')}</pattern>
                <pattern id="xm-bulb-b" width="120" height="20" patternUnits="userSpaceOnUse">{bulb(60, '#ef2835')}</pattern>
                <pattern id="xm-bulb-c" width="120" height="20" patternUnits="userSpaceOnUse">{bulb(100, '#ffe14d')}</pattern>
            </defs>
            <rect width="100%" height="20" fill="url(#xm-wire)" />
            <rect className="xm-bulbs xm-bulbs-a" width="100%" height="20" fill="url(#xm-bulb-a)" />
            <rect className="xm-bulbs xm-bulbs-b" width="100%" height="20" fill="url(#xm-bulb-b)" />
            <rect className="xm-bulbs xm-bulbs-c" width="100%" height="20" fill="url(#xm-bulb-c)" />
        </svg>
    );
}

/** Cinta caramelo, mini-sello vandalizado "NO Navidad '26" y el cordón interactivo
    "NO JALAR" colgando bajo el extremo izquierdo del navbar (sin chocar con menús),
    que hace bajar la garra peluda y activa/desactiva el Modo Gruñón Nocturno. */
export function SnowCap() {
    const dark = useSyncExternalStore(
        subscribeGrinchDark,
        getGrinchDarkSnapshot,
        getGrinchDarkServerSnapshot
    );
    const [pulling, setPulling] = useState(false);
    const [toast, setToast] = useState<string | null>(null);
    const toggleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const pullTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        if (!isChristmas) return;
        if (dark) {
            document.documentElement.setAttribute('data-grinch-dark', 'true');
        } else {
            document.documentElement.removeAttribute('data-grinch-dark');
        }
    }, [dark]);

    useEffect(() => {
        return () => {
            if (toggleTimer.current) clearTimeout(toggleTimer.current);
            if (pullTimer.current) clearTimeout(pullTimer.current);
            if (toastTimer.current) clearTimeout(toastTimer.current);
        };
    }, []);

    if (!isChristmas) return null;

    const handlePull = () => {
        if (toggleTimer.current) clearTimeout(toggleTimer.current);
        if (pullTimer.current) clearTimeout(pullTimer.current);
        if (toastTimer.current) clearTimeout(toastTimer.current);

        const next = !dark;
        setPulling(true);

        toggleTimer.current = setTimeout(() => {
            if (next) {
                document.documentElement.setAttribute('data-grinch-dark', 'true');
            } else {
                document.documentElement.removeAttribute('data-grinch-dark');
            }
            try {
                window.localStorage.setItem(GRINCH_DARK_KEY, next ? '1' : '0');
            } catch {
                // noop
            }
            window.dispatchEvent(new Event(GRINCH_DARK_EVENT));
            setToast(
                next
                    ? '¿APAGASTE EL HELPDESK? ASÍ ME GUSTA: MODO GRUÑÓN.'
                    : '¡UGH! OTRA VEZ LUZ NAVIDEÑA…'
            );
            toastTimer.current = setTimeout(() => setToast(null), 3200);
        }, 160);

        pullTimer.current = setTimeout(() => setPulling(false), 520);
    };

    return (
        <>
            {/* Borde superior caramelo + sello vandalizado */}
            <div className="xm-nav-ribbon" aria-hidden="true">
                <span className="xm-nav-stripe" />
                <span className="xm-nav-badge gl-marker">
                    <span className="xm-nav-badge-no">NO</span> Navidad &apos;26
                </span>
            </div>

            {/* Cordón mini "NO JALAR" colgando bajo el lado izquierdo del navbar */}
            <button
                type="button"
                onClick={handlePull}
                className={`xm-dash-cord ${pulling ? 'xm-dash-cord--pull' : ''} ${dark ? 'xm-dash-cord--dark' : ''}`}
                title={dark ? 'Encender luces del dashboard' : 'NO JALAR: activa el Modo Gruñón Nocturno'}
                aria-label={dark ? 'Volver al modo claro del dashboard' : 'No jalar: activar Modo Gruñón Nocturno'}
            >
                <span className="xm-dash-cord-line" aria-hidden="true" />
                <span className="xm-dash-cord-bead" aria-hidden="true" />
                <span className="xm-dash-cord-tag gl-marker">
                    {dark ? 'PRENDER LUZ' : 'NO JALAR'}
                </span>
            </button>

            {/* Garra peluda que baja desde el techo al jalar el cordón del dashboard */}
            <div className={`xm-dash-snatch-paw ${pulling ? 'xm-dash-snatch-paw--down' : ''}`} aria-hidden="true">
                <Image
                    src="/christmas/grinch-peek-hand.png"
                    alt=""
                    width={584}
                    height={674}
                    className="w-full h-auto block"
                />
            </div>

            {/* Toast travieso breve al cambiar de modo */}
            {toast && (
                <div className="xm-grinch-toast gl-marker" role="status" aria-live="polite">
                    <span className="xm-grinch-toast-dot" aria-hidden="true" />
                    <span>{toast}</span>
                </div>
            )}
        </>
    );
}

/** Gorro navideño editorial con trazo negro y pompón verde lima sobre la campana. */
export function SantaHat({ className = '' }: { className?: string }) {
    if (!isChristmas) return null;
    return (
        <svg className={`xm-hat ${className}`} viewBox="0 0 36 36" aria-hidden="true">
            <path
                d="M6 23 C7 12 13 5 21 5 C25.5 5 29 8.5 30.5 14 C28 11.5 25 11 23 12.2 L26.5 23 Z"
                fill="#dc1e2a"
                stroke="#0e1908"
                strokeWidth="2"
                strokeLinejoin="round"
            />
            <rect x="4.5" y="21" width="23.5" height="6.2" rx="3.1" fill="#ffffff" stroke="#0e1908" strokeWidth="2" />
            <circle cx="30" cy="15.5" r="3.4" fill="#a6ff3d" stroke="#0e1908" strokeWidth="1.8" />
        </svg>
    );
}

/** Pino chueco del Gruñón con trazo negro y estrella neón para la pestaña principal. */
export function TreeIcon({ className = '' }: { className?: string }) {
    if (!isChristmas) return null;
    return (
        <svg className={`xm-tree-ico ${className}`} viewBox="0 0 24 24" aria-hidden="true">
            <path
                d="M12.5 3.5 L17 10 H14.2 L18.5 16 H15.2 L19.2 20.5 H5 L8.8 16 H5.8 L9.8 10 H7.2 Z"
                fill="#76e81c"
                stroke="#0e1908"
                strokeWidth="1.5"
                strokeLinejoin="round"
            />
            <rect x="10.8" y="20.5" width="2.6" height="2.4" rx=".5" fill="#0e1908" />
            <circle cx="10.4" cy="12.5" r="1.35" fill="#dc1e2a" />
            <circle cx="14.2" cy="15.5" r="1.35" fill="#ffe14d" />
            <circle cx="9.6" cy="18" r="1.25" fill="#ffffff" />
            <path
                d="M12.5 0.6 L13.5 2.5 L15.6 2.8 L14 4.2 L14.4 6.3 L12.5 5.3 L10.6 6.3 L11 4.2 L9.4 2.8 L11.5 2.5 Z"
                fill="#ffe14d"
                stroke="#0e1908"
                strokeWidth=".9"
                strokeLinejoin="round"
            />
        </svg>
    );
}

/** Acebo editorial verde eléctrico + bayas carmesí en la tarjeta "Pendientes". */
export function HollySprig({ className = '' }: { className?: string }) {
    if (!isChristmas) return null;
    return (
        <svg className={`xm-holly ${className}`} viewBox="0 0 64 46" aria-hidden="true">
            <path
                d="M32 27 C23 22 14 25 4 18 C10 15 11 9 15 7 C17 13 23 13 26 11 C26 17 30 22 32 27 Z"
                fill="#52d60a"
                stroke="#0e1908"
                strokeWidth="2.2"
                strokeLinejoin="round"
            />
            <path
                d="M32 27 C41 22 50 25 60 18 C54 15 53 9 49 7 C47 13 41 13 38 11 C38 17 34 22 32 27 Z"
                fill="#29a600"
                stroke="#0e1908"
                strokeWidth="2.2"
                strokeLinejoin="round"
            />
            <circle cx="27" cy="29" r="5.2" fill="#dc1e2a" stroke="#0e1908" strokeWidth="2" />
            <circle cx="37" cy="29.5" r="5.2" fill="#ef2835" stroke="#0e1908" strokeWidth="2" />
            <circle cx="32" cy="35" r="5.2" fill="#b81420" stroke="#0e1908" strokeWidth="2" />
            <circle cx="25.5" cy="27.5" r="1.4" fill="#ffffff" opacity=".8" />
            <circle cx="35.5" cy="28" r="1.4" fill="#ffffff" opacity=".8" />
        </svg>
    );
}

const WATCHER_QUIPS = [
    '¿MÁS TICKETS?',
    'NO ME ENCANTA...',
    '¡CIERRA PENDIENTES!',
    'CERO ABRAZOS HOY',
    '¡SIN TOCAR LAS GARRAS!',
    'EL SLA NO ESPERA',
];

const SPARK_TEXTS = ['¡EY!', 'GRRR', '★', 'NO!', 'SLA!'];

interface WatcherSpark {
    id: number;
    dx: number;
    dy: number;
    text: string;
    rot: number;
    red: boolean;
}

/** El Gruñón asomado sobre el borde superior del panel de tickets:
    dos garras peludas reales aferradas al borde + ojos luminosos que siguen el cursor
    + cartelito de plumón clickeable + Easter egg de "Intento de Robo" cada 5 clics. */
export function PineBough() {
    const [quipIdx, setQuipIdx] = useState(0);
    const [clicks, setClicks] = useState(0);
    const [jolted, setJolted] = useState(false);
    const [heistActive, setHeistActive] = useState(false);
    const [sparks, setSparks] = useState<WatcherSpark[]>([]);
    const [look, setLook] = useState({ x: 0, y: 0 });
    const [blinking, setBlinking] = useState(false);
    const wrapRef = useRef<HTMLDivElement>(null);
    const joltTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const heistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const sparkSeq = useRef(0);

    useEffect(() => {
        if (!isChristmas) return;
        const onMove = (e: PointerEvent) => {
            const rect = wrapRef.current?.getBoundingClientRect();
            if (!rect) return;
            const dx = e.clientX - (rect.left + rect.width / 2);
            const dy = e.clientY - (rect.top + rect.height / 2);
            const d = Math.hypot(dx, dy) || 1;
            const k = Math.min(1, d / 320);
            setLook({ x: (dx / d) * k * 4.5, y: (dy / d) * k * 2.8 });
        };
        window.addEventListener('pointermove', onMove, { passive: true });
        return () => window.removeEventListener('pointermove', onMove);
    }, []);

    useEffect(() => {
        if (!isChristmas) return;
        let t1: ReturnType<typeof setTimeout>;
        let t2: ReturnType<typeof setTimeout>;
        const loop = () => {
            t1 = setTimeout(() => {
                setBlinking(true);
                t2 = setTimeout(() => {
                    setBlinking(false);
                    loop();
                }, 145);
            }, 3200 + Math.random() * 2600);
        };
        loop();
        return () => {
            clearTimeout(t1);
            clearTimeout(t2);
            if (joltTimer.current) clearTimeout(joltTimer.current);
            if (heistTimer.current) clearTimeout(heistTimer.current);
        };
    }, []);

    const burstSparks = useCallback((count: number) => {
        const created: WatcherSpark[] = Array.from({ length: count }, (_, idx) => {
            const id = ++sparkSeq.current;
            const spread = ((idx / Math.max(1, count - 1)) - 0.5) * 140;
            return {
                id,
                dx: spread + (Math.random() - 0.5) * 28,
                dy: -(26 + Math.random() * 36),
                text: SPARK_TEXTS[id % SPARK_TEXTS.length],
                rot: (Math.random() - 0.5) * 28,
                red: id % 2 === 0,
            };
        });
        setSparks((prev) => [...prev.slice(-8), ...created]);
        setTimeout(() => {
            const ids = new Set(created.map((s) => s.id));
            setSparks((prev) => prev.filter((s) => !ids.has(s.id)));
        }, 850);
    }, []);

    if (!isChristmas) return null;

    const handleClick = () => {
        const nextClicks = clicks + 1;
        setClicks(nextClicks);
        setQuipIdx((i) => (i + 1) % WATCHER_QUIPS.length);
        setJolted(true);
        if (joltTimer.current) clearTimeout(joltTimer.current);
        joltTimer.current = setTimeout(() => setJolted(false), 380);

        if (nextClicks % 5 === 0) {
            burstSparks(6);
            setHeistActive(true);
            if (heistTimer.current) clearTimeout(heistTimer.current);
            heistTimer.current = setTimeout(() => setHeistActive(false), 3600);
        } else {
            burstSparks(3);
        }
    };

    return (
        <>
            <div
                ref={wrapRef}
                className={`xm-bough ${jolted ? 'xm-bough--jolt' : ''} ${heistActive ? 'xm-bough--heist' : ''}`}
            >
                {/* Chispas de plumón al pinchar al Gruñón */}
                <div className="xm-watcher-sparks" aria-hidden="true">
                    {sparks.map((s) => (
                        <span
                            key={s.id}
                            className={`xm-watcher-spark gl-marker ${s.red ? 'xm-watcher-spark--red' : ''}`}
                            style={{
                                '--dx': `${s.dx}px`,
                                '--dy': `${s.dy}px`,
                                '--rot': `${s.rot}deg`,
                            } as React.CSSProperties}
                        >
                            {s.text}
                        </span>
                    ))}
                </div>

                <button
                    type="button"
                    onClick={handleClick}
                    className="xm-watcher-btn group"
                    title="Haz clic para provocar al Gruñón (¡prueba 5 veces!)"
                    aria-label="El Gruñón vigilando tus tickets. Haz clic para cambiar su comentario."
                >
                    {/* Ojos pícaros asomándose entre las dos garras peludas */}
                    <span className="xm-watcher-eyes-wrap" aria-hidden="true">
                        <svg viewBox="0 0 110 38" className="xm-watcher-eyes">
                            <defs>
                                <radialGradient id="xm-w-iris" cx="45%" cy="42%" r="60%">
                                    <stop offset="0%" stopColor="#f5ff7a" />
                                    <stop offset="55%" stopColor="#9ef92a" />
                                    <stop offset="100%" stopColor="#2ca600" />
                                </radialGradient>
                            </defs>
                            <path
                                d="M12 38 C16 14 36 4 55 4 C74 4 94 14 98 38 Z"
                                fill="#10360a"
                                stroke="#0e1908"
                                strokeWidth="2.4"
                            />
                            <path
                                d={heistActive ? 'M17 12 Q36 20 51 25' : 'M19 15 Q36 17 50 23'}
                                stroke="#90f226"
                                strokeWidth="3.2"
                                strokeLinecap="round"
                                fill="none"
                            />
                            <path
                                d={heistActive ? 'M93 12 Q74 20 59 25' : 'M91 15 Q74 17 60 23'}
                                stroke="#90f226"
                                strokeWidth="3.2"
                                strokeLinecap="round"
                                fill="none"
                            />
                            <g
                                style={{
                                    transformBox: 'fill-box',
                                    transformOrigin: 'center',
                                    transform: `scaleY(${blinking ? 0.08 : 1})`,
                                    transition: 'transform 120ms ease-out',
                                }}
                            >
                                <path d="M21 26 Q35 16 49 26 Q35 34 21 26 Z" fill="url(#xm-w-iris)" />
                                <g style={{ transform: `translate(${look.x}px, ${look.y}px)`, transition: 'transform 90ms ease-out' }}>
                                    <ellipse cx="36" cy="25.5" rx="4.2" ry="5.4" fill="#0c1506" />
                                    <circle cx="34.5" cy="23.8" r="1.4" fill="#ffffff" />
                                </g>

                                <path d="M61 26 Q75 16 89 26 Q75 34 61 26 Z" fill="url(#xm-w-iris)" />
                                <g style={{ transform: `translate(${look.x}px, ${look.y}px)`, transition: 'transform 90ms ease-out' }}>
                                    <ellipse cx="74" cy="25.5" rx="4.2" ry="5.4" fill="#0c1506" />
                                    <circle cx="72.5" cy="23.8" r="1.4" fill="#ffffff" />
                                </g>
                            </g>
                        </svg>
                    </span>

                    {/* Etiqueta de plumón clickeable junto a la garra */}
                    <span key={heistActive ? 'heist' : quipIdx} className={`xm-watcher-tag gl-marker ${heistActive ? 'xm-watcher-tag--heist' : ''}`}>
                        {heistActive ? '¡ME ROBO TUS PENDIENTES!' : WATCHER_QUIPS[quipIdx]}
                    </span>

                    {/* Dos garras peludas fotorrealistas aferradas al borde superior del panel */}
                    <Image
                        src="/christmas/grinch-edge-paws.png"
                        alt=""
                        width={900}
                        height={394}
                        className="xm-watcher-paws"
                        priority
                    />
                </button>
            </div>

            {/* Easter egg cada 5 clics: garra gigante irrumpe brevemente desde el borde derecho + sello */}
            <div className={`xm-heist-overlay ${heistActive ? 'xm-heist-overlay--active' : ''}`} aria-hidden="true">
                <div className="xm-heist-paw">
                    <Image
                        src="/christmas/grinch-peek-hand.png"
                        alt=""
                        width={584}
                        height={674}
                        className="w-full h-auto block"
                    />
                </div>
                {heistActive && (
                    <div className="xm-heist-stamp gl-marker">
                        ¡TICKETS ROBADOS!
                        <span className="xm-heist-sub gl-display">(Es broma, ciérralos tú)</span>
                    </div>
                )}
            </div>
        </>
    );
}

/** El trineo robado del Gruñón cruzando frente al globo verde eléctrico,
    tirado por su perrito con un solo asta atado y estela verde neón + carmesí. */
export function GlobeSleigh() {
    if (!isChristmas) return null;
    return (
        <div className="xm-sleigh" aria-hidden="true">
            <svg viewBox="0 0 164 42" fill="none">
                <path d="M10 34 H58 Q65 34 65 27" stroke="#0e1908" strokeWidth="2.6" strokeLinecap="round" />
                <path d="M14 29 H50 L57 17 H42 L39 22 H19 Z" fill="#dc1e2a" stroke="#0e1908" strokeWidth="1.6" strokeLinejoin="round" />

                <path d="M14 22 C8 12 16 3 28 5 C36 6 41 13 38 22 Z" fill="#218c04" stroke="#0e1908" strokeWidth="1.5" />
                <rect x="20" y="7" width="8" height="8" rx="1.2" fill="#ffe14d" stroke="#0e1908" strokeWidth="1.1" transform="rotate(-14 24 11)" />
                <rect x="30" y="9" width="7" height="7" rx="1.2" fill="#ef2835" stroke="#0e1908" strokeWidth="1.1" transform="rotate(12 33 12)" />

                <circle cx="44" cy="14" r="4.6" fill="#7be81c" stroke="#0e1908" strokeWidth="1.4" />
                <path d="M40 11 C41 6 47 5 51 9 L48 11 Z" fill="#dc1e2a" stroke="#0e1908" strokeWidth="1.2" />
                <circle cx="51.5" cy="9.5" r="1.4" fill="#ffffff" />

                <path d="M55 21 Q82 23 114 22" stroke="#0e1908" strokeWidth="1.2" strokeDasharray="3 2" opacity=".75" />

                <g transform="translate(112, 16)">
                    <path d="M2 12 C5 7 13 7 19 9 L24 4 L27 5 L25 11 C28 12 29 15 27 17 L24 17 L22 14 L13 15 L10 20 L7 20 L9 14 C6 14 3 13 2 12 Z" fill="#8b5a2b" stroke="#0e1908" strokeWidth="1.3" strokeLinejoin="round" />
                    <path d="M23 5 L26 -3 M25 0 L29 -1 M24 1 L21 -2" stroke="#5c3a1e" strokeWidth="1.6" strokeLinecap="round" />
                    <circle cx="23.5" cy="5.5" r="1.6" fill="#dc1e2a" />
                    <circle cx="28.2" cy="10.2" r="1.8" fill="#a6ff3d" className="xm-rudolph" />
                </g>
            </svg>
            <span className="xm-sleigh-trail" />
        </div>
    );
}
