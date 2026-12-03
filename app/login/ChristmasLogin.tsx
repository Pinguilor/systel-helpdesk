'use client';

import Image from 'next/image';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useFormStatus } from 'react-dom';
import {
    AnimatePresence,
    motion,
    useAnimationControls,
    useMotionTemplate,
    useMotionValue,
    useReducedMotion,
    useSpring,
} from 'framer-motion';
import { AlertTriangle, ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, Sparkles } from 'lucide-react';
import { login } from './actions';

/* Login de temporada (Navidad) — Campaña "Operación Gruñón" para Systel Helpdesk.
   Estética póster de estudio verde eléctrico con brazo peludo real sosteniendo la
   bandeja del login, tipografía de plumón vandalizada, cordón interactivo "NO JALAR"
   con modo apagón + ojos que siguen el cursor, y reacciones en vivo.
   Mantiene intacto el server action `login` y el switch único en lib/theme.ts. */

type Mood =
    | 'idle'
    | 'email'
    | 'password'
    | 'reveal'
    | 'ready'
    | 'error'
    | 'pending'
    | 'blackout'
    | 'poke';

interface HeadlineCopy {
    lines: string[];
    subTag: string;
}

const HEADLINES: Record<Exclude<Mood, 'poke'>, HeadlineCopy> = {
    idle: {
        lines: ['¿VERDE, RÁPIDO', 'Y SIN EXCUSAS?', 'AL FIN UN HELPDESK', 'DIFERENTE.'],
        subTag: 'Campaña Especial Diciembre · Systel Helpdesk',
    },
    email: {
        lines: ['¿OTRO TICKET', 'DE DICIEMBRE?', 'VEAMOS QUÉ TRAES...'],
        subTag: 'Revisando quién toca la puerta…',
    },
    password: {
        lines: ['TRANQUILO,', 'NO ESTOY MIRANDO...', '(CASI NADA).'],
        subTag: 'Promesa de gruñón certificado',
    },
    reveal: {
        lines: ['¡EY! TAPA ESO,', 'QUE ME TIENTO', 'A ROBARLA.'],
        subTag: 'Ojo con esa contraseña al aire',
    },
    ready: {
        lines: ['LISTO EL PAQUETE.', 'DALE A INGRESAR', 'Y DÉJAME EN PAZ.'],
        subTag: 'Credenciales listas sobre la bandeja',
    },
    error: {
        lines: ['¡JA! DATOS MALOS.', 'NI SANTA TE DEJA', 'ENTRAR ASÍ.'],
        subTag: 'Verifica tu correo o contraseña e intenta de nuevo',
    },
    pending: {
        lines: ['BUENO... PASA PUES.', 'FELIZ NAVIDAD', '(PERO SIN ABRAZOS).'],
        subTag: 'Abriendo tu panel de Systel Helpdesk…',
    },
    blackout: {
        lines: ['¿APAGASTE LA LUZ?', 'ASÍ ME GUSTA:', 'CERO NAVIDAD.'],
        subTag: 'Te avisé que decía NO JALAR…',
    },
};

const POKE_HEADLINES: HeadlineCopy[] = [
    {
        lines: ['¡EY! SIN TOCAR', 'QUE SE CAEN', 'LOS TICKETS.'],
        subTag: 'Equilibrar esta bandeja cuesta trabajo',
    },
    {
        lines: ['¿COSQUILLAS?', 'ESO NO ME QUITA', 'LO GRUÑÓN.'],
        subTag: 'Sigo odiando los villancicos igual',
    },
    {
        lines: ['SÍ, ES PELO REAL.', 'AHORA INICIA', 'SESIÓN, PORFA.'],
        subTag: '100% fibra verde de alta tensión',
    },
    {
        lines: ['¿TE QUEDASTE', 'PEGADO AL LOGIN?', 'LO SABÍA.'],
        subTag: 'Pero hay tickets esperándote adentro',
    },
    {
        lines: ['MENOS CLICS EN MÍ', 'Y MÁS TICKETS', 'RESUELTOS.'],
        subTag: 'El SLA no se responde solo',
    },
    {
        lines: ['¡SUELTA EL CALCETÍN!', 'ES MI ÚNICO', 'ESPÍRITU NAVIDEÑO.'],
        subTag: 'Y además hace juego con el botón',
    },
];

// Motas sutiles del estudio fotográfico (posiciones deterministas para SSR/CSR idéntico)
const MOTES = [
    { l: 7, t: 16, s: 5, d: 6.2, dl: -1.1 },
    { l: 19, t: 74, s: 4, d: 7.5, dl: -3.2 },
    { l: 31, t: 24, s: 6, d: 8.1, dl: -2.4 },
    { l: 44, t: 82, s: 4, d: 6.8, dl: -0.6 },
    { l: 57, t: 14, s: 5, d: 7.2, dl: -4.1 },
    { l: 73, t: 22, s: 6, d: 8.6, dl: -2.0 },
    { l: 86, t: 48, s: 4, d: 6.5, dl: -3.5 },
    { l: 92, t: 78, s: 5, d: 7.9, dl: -1.7 },
    { l: 14, t: 46, s: 3, d: 5.8, dl: -2.9 },
    { l: 64, t: 66, s: 4, d: 7.1, dl: -0.9 },
];

const BURST_GLYPHS = ['¡EY!', 'GRRR', '★', 'NO!', '✦', '¡OJO!'];

interface PopBurst {
    id: number;
    x: number;
    y: number;
    text: string;
    rot: number;
    color: string;
}

/* ---------------- Ojos luminosos en modo Apagón ---------------- */

function GlowingGrinchEyes({
    look,
    squint,
    wide,
}: {
    look: { x: number; y: number };
    squint: boolean;
    wide: boolean;
}) {
    const px = look.x * 7;
    const py = look.y * 4.5;
    const [blinking, setBlinking] = useState(false);

    useEffect(() => {
        let timer: ReturnType<typeof setTimeout>;
        let closeTimer: ReturnType<typeof setTimeout>;
        const schedule = () => {
            timer = setTimeout(() => {
                setBlinking(true);
                closeTimer = setTimeout(() => {
                    setBlinking(false);
                    schedule();
                }, 150);
            }, 2800 + Math.random() * 2400);
        };
        schedule();
        return () => {
            clearTimeout(timer);
            clearTimeout(closeTimer);
        };
    }, []);

    const lidScaleY = blinking ? 0.08 : squint ? 0.62 : wide ? 1.12 : 1;

    return (
        <motion.div
            initial={{ opacity: 0, scale: 0.84, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.88, y: -8 }}
            transition={{ type: 'spring', stiffness: 260, damping: 22 }}
            className="pointer-events-none select-none mb-2"
            aria-hidden="true"
        >
            <svg viewBox="0 0 220 74" className="w-[155px] sm:w-[190px] h-auto gl-eyes-glow overflow-visible">
                <defs>
                    <radialGradient id="gl-iris" cx="45%" cy="42%" r="60%">
                        <stop offset="0%" stopColor="#f5ff7a" />
                        <stop offset="55%" stopColor="#b9ff2c" />
                        <stop offset="100%" stopColor="#48b800" />
                    </radialGradient>
                </defs>

                {/* Cejas afiladas pícaras */}
                <path
                    d={wide ? 'M14 16 Q56 2 94 22' : 'M16 14 Q56 18 96 28'}
                    stroke="#7cf524"
                    strokeWidth="5.5"
                    strokeLinecap="round"
                    fill="none"
                    opacity="0.85"
                />
                <path
                    d={wide ? 'M206 16 Q164 2 126 22' : 'M204 14 Q164 18 124 28'}
                    stroke="#7cf524"
                    strokeWidth="5.5"
                    strokeLinecap="round"
                    fill="none"
                    opacity="0.85"
                />

                {/* Ojo Izquierdo */}
                <g
                    style={{
                        transformBox: 'fill-box',
                        transformOrigin: 'center',
                        transform: `scaleY(${lidScaleY})`,
                        transition: 'transform 130ms ease-out',
                    }}
                >
                    <path
                        d="M18 42 Q56 16 96 42 Q56 64 18 42 Z"
                        fill="url(#gl-iris)"
                    />
                    <g style={{ transform: `translate(${px}px, ${py}px)`, transition: 'transform 90ms ease-out' }}>
                        <ellipse cx="58" cy="41" rx="8.5" ry="11.5" fill="#071404" />
                        <circle cx="54" cy="36" r="3" fill="#ffffff" opacity="0.92" />
                    </g>
                </g>

                {/* Ojo Derecho */}
                <g
                    style={{
                        transformBox: 'fill-box',
                        transformOrigin: 'center',
                        transform: `scaleY(${lidScaleY})`,
                        transition: 'transform 130ms ease-out',
                    }}
                >
                    <path
                        d="M124 42 Q164 16 202 42 Q164 64 124 42 Z"
                        fill="url(#gl-iris)"
                    />
                    <g style={{ transform: `translate(${px}px, ${py}px)`, transition: 'transform 90ms ease-out' }}>
                        <ellipse cx="162" cy="41" rx="8.5" ry="11.5" fill="#071404" />
                        <circle cx="158" cy="36" r="3" fill="#ffffff" opacity="0.92" />
                    </g>
                </g>
            </svg>
        </motion.div>
    );
}

/* ---------------- Botón de envío ---------------- */

function SubmitButton({ onPending }: { onPending: (p: boolean) => void }) {
    const { pending } = useFormStatus();
    useEffect(() => {
        onPending(pending);
    }, [pending, onPending]);

    return (
        <button formAction={login} disabled={pending} className="gl-submit-btn group">
            {pending ? (
                <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Entrando a Helpdesk…</span>
                </>
            ) : (
                <>
                    <span>Ingresar a Helpdesk</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </>
            )}
        </button>
    );
}

/* ---------------- Escena Principal ---------------- */

function Scene() {
    const params = useSearchParams();
    const error = params?.get('error');
    const prefersReduced = useReducedMotion();

    const [focus, setFocus] = useState<'none' | 'email' | 'password'>('none');
    const [showPass, setShowPass] = useState(false);
    const [pending, setPending] = useState(false);
    const [touched, setTouched] = useState(false);
    const [emailOk, setEmailOk] = useState(false);
    const [passOk, setPassOk] = useState(false);

    // Interacciones lúdicas ("pegados en el login")
    const [blackout, setBlackout] = useState(false);
    const [cordSnatch, setCordSnatch] = useState(false);
    const [pokeIndex, setPokeIndex] = useState<number | null>(null);
    const [pokeCount, setPokeCount] = useState(0);
    const [bursts, setBursts] = useState<PopBurst[]>([]);
    const [look, setLook] = useState({ x: 0, y: 0 });
    const trayJoltControls = useAnimationControls();

    const emailRef = useRef<HTMLInputElement>(null);
    const passRef = useRef<HTMLInputElement>(null);
    const pokeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const cordTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const blackoutTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const burstId = useRef(0);

    // Luz de estudio + balanceo suave de bandeja con spring physics
    const rawSpotX = useMotionValue(66);
    const rawSpotY = useMotionValue(54);
    const spotX = useSpring(rawSpotX, { stiffness: 70, damping: 24 });
    const spotY = useSpring(rawSpotY, { stiffness: 70, damping: 24 });

    const rawTilt = useMotionValue(0);
    const rawShift = useMotionValue(0);
    const trayTilt = useSpring(rawTilt, { stiffness: 110, damping: 18 });
    const trayShift = useSpring(rawShift, { stiffness: 110, damping: 20 });

    const spotlightBg = useMotionTemplate`radial-gradient(460px circle at ${spotX}% ${spotY}%, ${
        blackout ? 'rgba(130, 255, 50, 0.13)' : 'rgba(202, 255, 102, 0.34)'
    } 0%, transparent 72%)`;

    const readFields = useCallback(() => {
        const e = emailRef.current?.value ?? '';
        const p = passRef.current?.value ?? '';
        setEmailOk(e.trim().length >= 3);
        setPassOk(p.length >= 4);
    }, []);

    // Revisar autocompletado del navegador
    useEffect(() => {
        const t1 = setTimeout(readFields, 350);
        const t2 = setTimeout(readFields, 1400);
        return () => {
            clearTimeout(t1);
            clearTimeout(t2);
        };
    }, [readFields]);

    // Seguimiento fluido del cursor para spotlight, balanceo de bandeja y ojos en apagón
    useEffect(() => {
        if (prefersReduced) return;
        const onMove = (e: PointerEvent) => {
            const w = window.innerWidth || 1;
            const h = window.innerHeight || 1;
            const nx = e.clientX / w; // 0..1
            const ny = e.clientY / h; // 0..1
            rawSpotX.set(nx * 100);
            rawSpotY.set(ny * 100);
            setLook({
                x: (nx - 0.35) * 2,
                y: (ny - 0.38) * 2,
            });
            // Al escribir dentro del formulario, la bandeja se queda firme para comodidad total
            if (focus === 'none') {
                rawTilt.set((nx - 0.5) * 2.4);
                rawShift.set((nx - 0.5) * 8);
            } else {
                rawTilt.set(0);
                rawShift.set(0);
            }
        };
        window.addEventListener('pointermove', onMove, { passive: true });
        return () => window.removeEventListener('pointermove', onMove);
    }, [focus, prefersReduced, rawShift, rawSpotX, rawSpotY, rawTilt]);

    // Estabilizar bandeja al enfocar un campo
    useEffect(() => {
        if (focus !== 'none') {
            rawTilt.set(0);
            rawShift.set(0);
        }
    }, [focus, rawShift, rawTilt]);

    useEffect(() => {
        return () => {
            if (pokeTimer.current) clearTimeout(pokeTimer.current);
            if (cordTimer.current) clearTimeout(cordTimer.current);
            if (blackoutTimer.current) clearTimeout(blackoutTimer.current);
        };
    }, []);

    const spawnBursts = useCallback((clientX: number, clientY: number, count = 4) => {
        const next: PopBurst[] = Array.from({ length: count }, (_, idx) => {
            const id = ++burstId.current;
            const angle = ((idx / count) * Math.PI * 1.4 - Math.PI * 1.2) + (Math.random() - 0.5) * 0.4;
            const dist = 34 + Math.random() * 48;
            return {
                id,
                x: clientX + Math.cos(angle) * dist,
                y: clientY + Math.sin(angle) * dist,
                text: BURST_GLYPHS[id % BURST_GLYPHS.length],
                rot: (Math.random() - 0.5) * 32,
                color: id % 3 === 0 ? '#dc1e2a' : id % 3 === 1 ? '#0e1908' : '#ffffff',
            };
        });
        setBursts((prev) => [...prev.slice(-14), ...next]);
        setTimeout(() => {
            const ids = new Set(next.map((b) => b.id));
            setBursts((prev) => prev.filter((b) => !ids.has(b.id)));
        }, 950);
    }, []);

    const handlePoke = (e: React.MouseEvent<HTMLElement>) => {
        const nextCount = pokeCount + 1;
        setPokeCount(nextCount);
        setPokeIndex((nextCount - 1) % POKE_HEADLINES.length);
        if (!prefersReduced) {
            void trayJoltControls.start({
                y: [0, -10, 3, -3, 0],
                rotate: [0, -2.2, 1.8, -0.8, 0],
                transition: { duration: 0.42, ease: 'easeOut' },
            });
        }
        spawnBursts(e.clientX, e.clientY, nextCount % 5 === 0 ? 8 : 4);
        if (pokeTimer.current) clearTimeout(pokeTimer.current);
        pokeTimer.current = setTimeout(() => setPokeIndex(null), 3200);
    };

    const handlePullCord = () => {
        setPokeIndex(null);
        if (pokeTimer.current) clearTimeout(pokeTimer.current);
        if (blackoutTimer.current) clearTimeout(blackoutTimer.current);
        if (cordTimer.current) clearTimeout(cordTimer.current);

        setCordSnatch(true);
        if (!prefersReduced) {
            void trayJoltControls.start({
                y: [0, -5, 2, 0],
                rotate: [0, -1.2, 0.9, 0],
                transition: { duration: 0.36, ease: 'easeOut' },
            });
        }
        blackoutTimer.current = setTimeout(() => {
            setBlackout((b) => !b);
        }, 150);
        cordTimer.current = setTimeout(() => {
            setCordSnatch(false);
        }, 420);
    };

    const onFieldChange = () => {
        setTouched(true);
        readFields();
    };

    const errorActive = !!error && !touched;

    useEffect(() => {
        if (errorActive && !prefersReduced) {
            void trayJoltControls.start({
                x: [0, -10, 9, -7, 5, -2, 0],
                rotate: [0, -1.8, 1.5, -1, 0.5, 0],
                transition: { duration: 0.55, ease: 'easeOut' },
            });
        }
    }, [errorActive, prefersReduced, trayJoltControls]);
    const bothReady = emailOk && passOk && !errorActive;

    const mood: Mood = pending
        ? 'pending'
        : pokeIndex !== null
        ? 'poke'
        : showPass
        ? 'reveal'
        : focus === 'password'
        ? 'password'
        : errorActive && focus === 'none'
        ? 'error'
        : focus === 'email'
        ? 'email'
        : blackout
        ? 'blackout'
        : bothReady
        ? 'ready'
        : 'idle';

    const copy = mood === 'poke' && pokeIndex !== null ? POKE_HEADLINES[pokeIndex] : HEADLINES[mood as Exclude<Mood, 'poke'>];
    const headlineKey = `${mood}-${pokeIndex ?? 0}`;

    // Posición de la garra peluda superior (anclada al borde superior de la ventana)
    const pawY = cordSnatch
        ? '-14%'
        : showPass
        ? '-34%'
        : errorActive
        ? '-42%'
        : blackout
        ? '-54%'
        : focus === 'password'
        ? '-48%'
        : '-74%';

    const pawRotate = cordSnatch ? -8 : showPass ? 7 : focus === 'password' ? -4 : 0;

    return (
        <div className={`xml-root ${blackout ? 'gl-blackout' : ''}`}>
            {/* Textura de estudio impreso + spotlight dinámico */}
            <div className="gl-grain" aria-hidden="true" />
            <motion.div className="gl-spotlight" style={{ background: spotlightBg }} aria-hidden="true" />

            {/* Motas sutiles flotando en la luz del estudio */}
            <div className="gl-motes" aria-hidden="true">
                {MOTES.map((m, i) => (
                    <span
                        key={i}
                        className="gl-mote"
                        style={{
                            left: `${m.l}%`,
                            top: `${m.t}%`,
                            width: m.s,
                            height: m.s,
                            animationDuration: `${m.d}s`,
                            animationDelay: `${m.dl}s`,
                        }}
                    />
                ))}
            </div>

            {/* Partículas de plumón al pinchar el brazo o el calcetín */}
            <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden" aria-hidden="true">
                <AnimatePresence>
                    {bursts.map((b) => (
                        <motion.span
                            key={b.id}
                            initial={{ opacity: 0, scale: 0.4, x: b.x, y: b.y, rotate: b.rot }}
                            animate={{ opacity: [0, 1, 1, 0], scale: [0.5, 1.15, 1, 0.85], y: b.y - 54 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.9, ease: 'easeOut' }}
                            className="gl-marker fixed top-0 left-0 text-xl sm:text-2xl font-bold select-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.28)]"
                            style={{ color: blackout && b.color === '#0e1908' ? '#a6ff3d' : b.color }}
                        >
                            {b.text}
                        </motion.span>
                    ))}
                </AnimatePresence>
            </div>

            {/* Mano peluda superior anclada al borde superior + cordón "NO JALAR" */}
            <div className="fixed top-0 right-3 sm:right-8 lg:right-12 z-40 flex items-start gap-1.5 sm:gap-2 pointer-events-none">
                {/* Garra peluda fotorrealista bajando desde el techo (oculta en móviles muy angostos para no tapar el logo) */}
                <motion.div
                    animate={{ y: pawY, rotate: pawRotate }}
                    transition={{ type: 'spring', stiffness: 210, damping: 18 }}
                    className="hidden sm:block w-[142px] lg:w-[178px] -mr-2 origin-top pointer-events-none select-none drop-shadow-[0_14px_24px_rgba(6,38,2,0.38)]"
                    aria-hidden="true"
                >
                    <Image
                        src="/christmas/grinch-peek-hand.png"
                        alt=""
                        width={584}
                        height={674}
                        className="w-full h-auto block"
                        priority
                    />
                </motion.div>

                {/* Cordón interactivo "NO JALAR" */}
                <motion.button
                    type="button"
                    onClick={handlePullCord}
                    whileHover={{ y: 5 }}
                    whileTap={{ y: 20 }}
                    animate={{ y: cordSnatch ? 18 : 0 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 14 }}
                    className="gl-cord-btn pointer-events-auto group flex flex-col items-center cursor-pointer focus:outline-none"
                    title={blackout ? 'Volver a encender las luces' : 'No jales este cordón…'}
                    aria-label={blackout ? 'Encender la luz del estudio' : 'No jalar: interruptor sorpresa del Gruñón'}
                >
                    <span className="block w-1.5 h-9 sm:h-16 gl-cord-stripe shadow-sm rounded-b-full" />
                    <span className="w-3 h-3 -mt-1 rounded-full bg-amber-300 border-2 border-[#0e1908] shadow-sm" />
                    <span
                        className={`gl-cord-tag gl-marker -mt-0.5 px-2.5 py-1 rounded-lg border-2 border-[#0e1908] text-xs sm:text-[13px] leading-none tracking-wide shadow-[0_3px_0_#0e1908] transition-colors ${
                            blackout
                                ? 'bg-[#a6ff3d] text-[#0b1905] group-hover:bg-[#bcff6b]'
                                : 'bg-[#dc1e2a] text-white group-hover:bg-[#ef2835]'
                        }`}
                    >
                        {blackout ? 'PRENDER LUZ' : 'NO JALAR'}
                    </span>
                </motion.button>
            </div>

            {/* Escenario principal: Póster Editorial (Izq) + Bandeja con Login y Brazo Peludo (Der) */}
            <main className="relative z-10 flex-1 w-full max-w-[1380px] mx-auto px-5 sm:px-8 lg:px-12 pt-20 sm:pt-14 lg:pt-0 grid grid-cols-1 lg:grid-cols-12 items-center lg:items-stretch gap-6 lg:gap-4">
                {/* COLUMNA IZQUIERDA: Marca vandalizada + Titular gigante de plumón */}
                <div className="lg:col-span-6 flex flex-col items-center lg:items-start justify-center text-center lg:text-left pt-2 lg:py-10 lg:pr-4">
                    {/* Ojos luminosos que aparecen solo en modo Apagón */}
                    <AnimatePresence>
                        {blackout && (
                            <GlowingGrinchEyes
                                look={look}
                                squint={focus === 'email' || focus === 'password'}
                                wide={showPass || errorActive}
                            />
                        )}
                    </AnimatePresence>

                    {/* Lockup de marca inspirado en el póster: Badge Systel + "NO me encanta la Navidad" */}
                    <motion.div
                        initial={{ opacity: 0, y: -18 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                        className="flex flex-col items-center lg:items-start"
                    >
                        {/* Placa corporativa Systel + sello rojo Helpdesk */}
                        <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white border-[2.5px] border-[#0e1908] shadow-[0_6px_0_#0e1908,0_16px_30px_rgba(6,40,2,0.22)]">
                            <Image
                                src="/systeltlda.png"
                                alt="Logo Systel"
                                width={150}
                                height={48}
                                className="h-8 sm:h-9 w-auto object-contain"
                                priority
                            />
                            <span className="h-6 w-[2px] bg-[#0e1908]/15" aria-hidden="true" />
                            <span className="px-2.5 py-1 rounded-lg bg-[#dc1e2a] text-white text-[11px] sm:text-xs font-extrabold uppercase tracking-wider shadow-inner">
                                Helpdesk
                            </span>
                        </div>

                        {/* Eslogan vandalizado: "NO" en plumón + "me encanta la Navidad" en blanco limpio */}
                        <div className="mt-4 flex items-baseline justify-center lg:justify-start gap-1.5 sm:gap-2">
                            <motion.span
                                initial={{ scale: 1.7, rotate: -22, opacity: 0 }}
                                animate={{ scale: 1, rotate: -10, opacity: 1 }}
                                transition={{ delay: 0.25, type: 'spring', stiffness: 320, damping: 16 }}
                                className={`gl-marker inline-block text-4xl sm:text-5xl leading-none -mr-1 select-none ${
                                    blackout
                                        ? 'text-[#a6ff3d] drop-shadow-[0_0_16px_rgba(166,255,61,0.55)]'
                                        : 'text-[#0c1506]'
                                }`}
                            >
                                NO
                            </motion.span>
                            <span className="gl-display text-xl sm:text-2xl md:text-[27px] font-extrabold tracking-tight text-white drop-shadow-[0_2px_10px_rgba(6,40,2,0.3)]">
                                me encanta la Navidad
                            </span>
                        </div>
                    </motion.div>

                    {/* Titular gigante de plumón rebelde que reacciona en tiempo real */}
                    <div className="mt-4 sm:mt-6 w-full max-w-[560px] min-h-[146px] sm:min-h-[210px] lg:min-h-[248px] flex flex-col justify-center">
                        <AnimatePresence mode="wait">
                            <motion.div
                                key={headlineKey}
                                initial={{ opacity: 0, y: 12, rotate: -5.5, scale: 0.96 }}
                                animate={{
                                    opacity: 1,
                                    y: 0,
                                    rotate: -3.2,
                                    scale: 1,
                                    transition: { type: 'spring', stiffness: 360, damping: 24 },
                                }}
                                exit={{
                                    opacity: 0,
                                    y: -8,
                                    rotate: -1.5,
                                    scale: 0.97,
                                    transition: { duration: 0.14, ease: 'easeIn' },
                                }}
                                className="origin-center lg:origin-left"
                            >
                                <h1
                                    className={`gl-marker uppercase text-[clamp(2.15rem,5.2vw,4.15rem)] leading-[0.95] tracking-normal ${
                                        errorActive
                                            ? blackout
                                                ? 'text-[#ff6470]'
                                                : 'text-[#6c060d]'
                                            : blackout
                                            ? 'text-[#a6ff3d] drop-shadow-[0_0_24px_rgba(166,255,61,0.32)]'
                                            : 'text-[#0c1506]'
                                    }`}
                                    role="status"
                                    aria-live="polite"
                                >
                                    {copy.lines.map((ln, idx) => (
                                        <span key={idx} className="block">
                                            {ln}
                                        </span>
                                    ))}
                                </h1>

                                {/* Trazo de plumón dibujado bajo el titular */}
                                <svg
                                    viewBox="0 0 280 22"
                                    className="w-44 sm:w-60 h-4 mt-2 mx-auto lg:mx-0 overflow-visible"
                                    aria-hidden="true"
                                >
                                    <motion.path
                                        d="M4 14 Q74 4 150 13 T274 9"
                                        fill="none"
                                        stroke={
                                            errorActive
                                                ? '#dc1e2a'
                                                : blackout
                                                ? '#a6ff3d'
                                                : '#0c1506'
                                        }
                                        strokeWidth="5"
                                        strokeLinecap="round"
                                        initial={{ pathLength: 0, opacity: 0.2 }}
                                        animate={{ pathLength: 1, opacity: 0.9 }}
                                        transition={{ duration: 0.45, ease: 'easeOut' }}
                                    />
                                </svg>
                            </motion.div>
                        </AnimatePresence>
                    </div>

                    {/* Subtítulo editorial + contador travieso de interacciones */}
                    <div className="mt-3 sm:mt-4 flex flex-wrap items-center justify-center lg:justify-start gap-2.5">
                        <span
                            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs sm:text-[13px] font-bold border transition-colors ${
                                blackout
                                    ? 'bg-[#a6ff3d]/10 border-[#a6ff3d]/35 text-[#c8ff87]'
                                    : 'bg-[#0c1506]/10 border-[#0c1506]/20 text-[#0c1506]'
                            }`}
                        >
                            <Sparkles className="w-3.5 h-3.5 shrink-0" />
                            <span>{copy.subTag}</span>
                        </span>

                        {pokeCount > 0 ? (
                            <motion.span
                                key={pokeCount}
                                initial={{ scale: 0.78, rotate: -6 }}
                                animate={{ scale: 1, rotate: 0 }}
                                transition={{ type: 'spring', stiffness: 400, damping: 16 }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold bg-[#dc1e2a] text-white border-2 border-[#0e1908] shadow-[0_2px_0_#0e1908]"
                            >
                                🐾 {pokeCount} {pokeCount === 1 ? 'toque al Gruñón' : 'toques al Gruñón'}
                            </motion.span>
                        ) : (
                            <span
                                className={`hidden sm:inline-flex items-center px-3 py-1.5 rounded-full text-xs font-semibold ${
                                    blackout ? 'text-[#a6ff3d]/70' : 'text-[#0c1506]/65'
                                }`}
                            >
                                Tip: pincha el brazo peludo o jala el cordón
                            </span>
                        )}
                    </div>
                </div>

                {/* COLUMNA DERECHA: Bandeja esmeralda + Tarjeta Login sostenida por el Brazo Peludo */}
                <div className="lg:col-span-6 flex flex-col items-center justify-end self-end w-full">
                    <motion.div
                        initial={{ opacity: 0, y: 72 }}
                        animate={{
                            opacity: 1,
                            y: pending ? -14 : 0,
                        }}
                        transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                        style={{
                            rotate: trayTilt,
                            x: trayShift,
                            transformOrigin: '50% 100%',
                        }}
                        className="relative w-full max-w-[540px] lg:max-w-[660px] flex flex-col items-center"
                    >
                        {/* Wrapper con sacudida imperativa (nunca desmonta el formulario ni la imagen) */}
                        <motion.div
                            animate={trayJoltControls}
                            className="relative w-full flex flex-col items-center"
                        >
                            {/* TARJETA DE LOGIN: apoyada limpiamente sobre la superficie de la bandeja */}
                            <section
                                aria-label="Iniciar sesión en Systel Helpdesk"
                                className="relative z-20 w-[82%] sm:w-[71%] max-w-[398px] ml-[10%] sm:ml-[14%] -mb-[6.6%] sm:-mb-[7.2%] gl-card rounded-[24px] px-6 sm:px-7 pt-6 sm:pt-7 pb-6"
                            >
                                {/* Sello / Sticker inclinado en la esquina superior derecha */}
                                <motion.div
                                    key={bothReady ? 'ready' : errorActive ? 'err' : 'tag'}
                                    initial={{ scale: 1.35, rotate: 14, opacity: 0 }}
                                    animate={{ scale: 1, rotate: 6, opacity: 1 }}
                                    transition={{ type: 'spring', stiffness: 360, damping: 18 }}
                                    className={`gl-marker absolute -top-3.5 -right-3 px-3 py-1 rounded-xl border-2 border-[#0e1908] text-xs sm:text-[13px] tracking-wide shadow-[0_3px_0_#0e1908] select-none ${
                                        errorActive
                                            ? 'bg-[#dc1e2a] text-white'
                                            : bothReady
                                            ? 'bg-[#8bf124] text-[#0b1905]'
                                            : 'bg-[#ffe14d] text-[#0b1905]'
                                    }`}
                                >
                                    {errorActive ? '¡DATOS MALOS!' : bothReady ? '✓ ¡LISTO!' : "EDICIÓN '26"}
                                </motion.div>

                                {/* Encabezado limpio del formulario */}
                                <div className="mb-5">
                                    <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#248f00]">
                                        Portal de Tickets
                                    </p>
                                    <h2 className="gl-display text-2xl sm:text-[26px] font-extrabold text-[#0e1908] leading-tight mt-0.5">
                                        Iniciar sesión
                                    </h2>
                                    <p className="text-[13.5px] text-slate-500 mt-1 leading-snug">
                                        {errorActive
                                            ? 'Por favor, verifique los datos ingresados.'
                                            : 'Ingresa tus credenciales para gestionar tus tickets.'}
                                    </p>
                                </div>

                                {/* Alerta de error de Supabase Auth */}
                                <AnimatePresence>
                                    {errorActive && (
                                        <motion.div
                                            initial={{ opacity: 0, y: -6, height: 0 }}
                                            animate={{ opacity: 1, y: 0, height: 'auto' }}
                                            exit={{ opacity: 0, height: 0 }}
                                            className="mb-4 overflow-hidden"
                                        >
                                            <div className="flex items-start gap-2.5 rounded-xl bg-red-50 border-2 border-red-200 px-3.5 py-2.5 text-left text-xs sm:text-[13px] font-semibold text-red-800">
                                                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                                                <span>{error}</span>
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>

                                {/* Formulario con server action original */}
                                <form className="space-y-3.5">
                                    <div>
                                        <label
                                            htmlFor="email"
                                            className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                                        >
                                            Correo electrónico
                                        </label>
                                        <div className="relative">
                                            <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                            <input
                                                ref={emailRef}
                                                id="email"
                                                name="email"
                                                type="email"
                                                autoComplete="email"
                                                required
                                                placeholder="nombre@empresa.cl"
                                                onFocus={() => setFocus('email')}
                                                onBlur={() => {
                                                    setFocus('none');
                                                    readFields();
                                                }}
                                                onChange={onFieldChange}
                                                className="gl-input pl-10 pr-4 py-3"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label
                                            htmlFor="password"
                                            className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                                        >
                                            Contraseña
                                        </label>
                                        <div className="relative">
                                            <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                            <input
                                                ref={passRef}
                                                id="password"
                                                name="password"
                                                type={showPass ? 'text' : 'password'}
                                                autoComplete="current-password"
                                                required
                                                placeholder="••••••••"
                                                onFocus={() => setFocus('password')}
                                                onBlur={() => {
                                                    setFocus('none');
                                                    readFields();
                                                }}
                                                onChange={onFieldChange}
                                                className="gl-input pl-10 pr-11 py-3"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowPass((v) => !v)}
                                                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-[#1c8000] hover:bg-emerald-50 transition-colors cursor-pointer"
                                                aria-label={showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                                                title={showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                                            >
                                                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                            </button>
                                        </div>
                                    </div>

                                    <div className="pt-1.5">
                                        <SubmitButton onPending={setPending} />
                                    </div>
                                </form>
                            </section>

                            {/* Sombra de contacto entre la base de la tarjeta y la bandeja esmeralda */}
                            <div
                                className="relative z-15 w-[74%] sm:w-[65%] max-w-[378px] ml-[10%] sm:ml-[14%] h-4 -mb-4 gl-tray-shadow pointer-events-none"
                                aria-hidden="true"
                            />

                            {/* BRAZO PELUDO FOTORREALISTA + BANDEJA ESMERALDA + CALCETÍN ROJO */}
                            <div
                                onClick={handlePoke}
                                role="button"
                                tabIndex={0}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        const rect = e.currentTarget.getBoundingClientRect();
                                        handlePoke({
                                            clientX: rect.left + rect.width * 0.5,
                                            clientY: rect.top + rect.height * 0.45,
                                        } as React.MouseEvent<HTMLElement>);
                                    }
                                }}
                                aria-label="Brazo peludo del Gruñón sosteniendo la bandeja. Haz clic para hacerle cosquillas."
                                title="¡Pincha el brazo o el calcetín!"
                                className="relative z-10 w-full cursor-pointer group select-none focus:outline-none"
                            >
                                <Image
                                    src="/christmas/grinch-tray-arm.png"
                                    alt="Brazo peludo verde sosteniendo la bandeja navideña de Systel Helpdesk"
                                    width={985}
                                    height={472}
                                    className="w-full h-auto block drop-shadow-[0_18px_28px_rgba(4,34,2,0.34)] transition-transform duration-200 group-hover:scale-[1.01]"
                                    priority
                                />
                            </div>
                        </motion.div>
                    </motion.div>
                </div>
            </main>

            {/* Pie de página sutil estilo letra chica de campaña */}
            <footer
                className={`relative lg:fixed lg:bottom-3.5 lg:left-8 z-20 px-5 py-3 lg:p-0 text-center lg:text-left text-[11px] font-semibold tracking-tight transition-colors ${
                    blackout ? 'text-[#a6ff3d]/55' : 'text-[#0a2104]/70'
                }`}
            >
                &copy; {new Date().getFullYear()} Creado por Loopdeskapp - Desarrollo de Software y soluciones a medida
            </footer>
        </div>
    );
}

export function ChristmasLogin() {
    return (
        <Suspense fallback={<div className="xml-root" />}>
            <Scene />
        </Suspense>
    );
}
