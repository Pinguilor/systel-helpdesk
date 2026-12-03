'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import {
    ArrowLeft, Check, ChevronRight, Copy, Flag, MapPin, UserPlus, X, Ban, Search, Calendar, Clock,
    FileCheck2, Download, PenLine, ShieldCheck, Timer, Zap, User, AlignLeft, Pencil, ChevronDown, ArrowUpRight,
} from 'lucide-react';
import { AnularTicketModal } from './AnularTicketModal';
import { CloseTicketModal } from './CloseTicketModal';
import { ActaCierrePDF } from './ActaCierrePDF';
import { closeTicketWithActaAction, updateTicketPropertiesAction, updateChildTicketDescription } from '../actions';
import { Adjuntos } from './Adjuntos';
import { ESTADOS, PRIORIDADES, fmtFechaCorta, haceCuanto, isTerminalEstado } from './ticketMeta';

const PDFDownloadLink = dynamic(() => import('@react-pdf/renderer').then(mod => mod.PDFDownloadLink), { ssr: false });

// Halo suave de fondo según el estado (siempre claro: línea Systel blanca)
const HALO: Record<string, string> = {
    esperando_agente: 'bg-slate-200', abierto: 'bg-sky-200', pendiente: 'bg-orange-200', programado: 'bg-purple-200',
    en_progreso: 'bg-indigo-200', resuelto: 'bg-teal-200', cerrado: 'bg-emerald-200', anulado: 'bg-rose-200',
};

const fmtDuracion = (ms: number) => {
    const min = Math.max(0, Math.round(ms / 60000));
    if (min < 1) return 'menos de 1 min';
    if (min < 60) return `${min} min`;
    const h = Math.floor(min / 60), m = min % 60;
    if (h < 24) return m ? `${h} h ${m} min` : `${h} h`;
    const d = Math.floor(h / 24), hh = h % 24;
    return hh ? `${d} d ${hh} h` : `${d} d`;
};

interface Props {
    ticket: any;
    parentTicket?: { id: string; numero_ticket: number; titulo: string } | null;
    messages: any[];
    currentUserId: string;
    isAgent?: boolean;
    isAdmin?: boolean;
    agents?: { id: string; full_name: string }[];
    inventarioTicket?: any[];
    ayudantesNombres?: string[];
}

export default function TicketHero({ ticket, parentTicket, messages, currentUserId, isAgent, isAdmin, agents = [], inventarioTicket = [], ayudantesNombres = [] }: Props) {
    const router = useRouter();
    const [copied, setCopied] = useState(false);
    const [showAnular, setShowAnular] = useState(false);
    const [showClose, setShowClose] = useState(false);
    const [showAssign, setShowAssign] = useState(false);

    const estado = ESTADOS[ticket.estado] ?? ESTADOS.esperando_agente;
    const EstadoIcon = estado.icon;
    const prioridad = PRIORIDADES[ticket.prioridad] ?? null;
    const terminal = isTerminalEstado(ticket.estado);

    const hoursSinceCreation = (Date.now() - new Date(ticket.fecha_creacion).getTime()) / 3600000;
    const canCancel = !terminal && (isAdmin || (currentUserId === ticket.creado_por && hoursSinceCreation <= 2));
    const canClose = !!isAgent && !terminal;
    const canAssign = !!isAdmin && !terminal && !ticket.agente_asignado_id;
    const tieneActa = ticket.estado !== 'anulado' && !!ticket.firma_cliente;

    // Hitos del ticket, derivados del historial
    const hitos = useMemo(() => {
        const first = (re: RegExp) => messages.find(m => re.test(m.mensaje || ''))?.creado_en as string | undefined;
        return {
            asignado: first(/Se ha asignado el agente|se ha asignado este ticket/i),
            enCurso: messages.find(m => m.tipo_evento === 'visita_programada')?.creado_en || first(/Estado cambiado a (En Progreso|Programado|Pendiente)/i),
            cierre: ticket.fecha_resolucion || first(/Se ha cerrado el ticket/i),
        };
    }, [messages, ticket.fecha_resolucion]);

    const pendienteMotivo = useMemo(() => {
        if (ticket.estado !== 'pendiente') return null;
        const m = [...messages].reverse().find(x => /^TICKET PENDIENTE:/i.test(x.mensaje || ''));
        return m ? m.mensaje.replace(/^TICKET PENDIENTE:\s*/i, '').trim() : null;
    }, [messages, ticket.estado]);

    const creado = new Date(ticket.fecha_creacion).getTime();
    const respuesta = hitos.asignado ? fmtDuracion(new Date(hitos.asignado).getTime() - creado) : null;
    const resolucion = hitos.cierre ? fmtDuracion(new Date(hitos.cierre).getTime() - creado) : null;

    const direccion = ticket.restaurantes?.direccion;
    const mapsUrl = direccion
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${direccion} ${ticket.restaurantes?.region ?? ''}`)}`
        : null;
    const ruta = [ticket.tipo_servicio?.nombre, ticket.categoria?.nombre, ticket.subcategoria?.nombre].filter(Boolean) as string[];

    return (
        <section className="relative rounded-3xl bg-white ring-1 ring-slate-200 shadow-sm overflow-hidden">
            {/* Halo decorativo muy suave */}
            <div aria-hidden className={`pointer-events-none absolute -top-32 -right-24 h-72 w-72 rounded-full blur-3xl opacity-50 ${HALO[ticket.estado] ?? HALO.abierto}`} />
            <div aria-hidden className="pointer-events-none absolute -bottom-40 -left-24 h-72 w-72 rounded-full blur-3xl opacity-30 bg-indigo-100" />

            <div className="relative p-4 sm:p-7">
                {/* Fila 1: navegación + ruta + estado */}
                <div className="flex items-center gap-2 flex-wrap">
                    <button
                        type="button"
                        onClick={() => router.back()}
                        className="h-9 w-9 rounded-xl bg-white ring-1 ring-slate-200 text-slate-600 flex items-center justify-center hover:bg-slate-50 transition"
                        aria-label="Volver"
                    >
                        <ArrowLeft className="w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            navigator.clipboard.writeText(`NC-${ticket.numero_ticket}`);
                            setCopied(true);
                            setTimeout(() => setCopied(false), 1800);
                        }}
                        className="group h-9 inline-flex items-center gap-2 rounded-xl bg-white ring-1 ring-slate-200 px-3 font-mono text-sm font-black tracking-wider text-slate-800 hover:bg-slate-50 transition"
                        title="Copiar número"
                    >
                        NC-{ticket.numero_ticket}
                        {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600" />}
                    </button>
                    <div className="flex items-center gap-2 ml-auto">
                        {prioridad && (
                            <span className={`h-8 inline-flex items-center gap-1.5 rounded-full px-3 text-xs font-bold ring-1 ${prioridad.chip}`}>
                                <Flag className="w-3.5 h-3.5" /> {prioridad.label}
                            </span>
                        )}
                        <span className={`h-8 inline-flex items-center gap-2 rounded-full px-3 text-xs font-black ring-1 ${estado.pill}`}>
                            <span className="relative flex h-2 w-2">
                                {!terminal && <span className={`absolute inline-flex h-full w-full rounded-full opacity-60 animate-ping ${estado.dot}`} />}
                                <span className={`relative inline-flex h-2 w-2 rounded-full ${estado.dot}`} />
                            </span>
                            <EstadoIcon className="w-3.5 h-3.5" />
                            {estado.label}
                        </span>
                    </div>
                </div>

                {/* Fila 2: título + acción */}
                <div className="mt-5 flex flex-col lg:flex-row lg:items-end gap-4 lg:gap-8">
                    <div className="min-w-0 flex-1">
                        {parentTicket && (
                            <button
                                type="button"
                                onClick={() => router.push(`/dashboard/ticket/${parentTicket.id}`)}
                                className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-amber-50 ring-1 ring-amber-200 px-2.5 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100 transition"
                            >
                                <ArrowLeft className="w-3 h-3" /> Derivado de NC-{parentTicket.numero_ticket}
                            </button>
                        )}
                        {/* Categorización completa, junta; la acción final (lo que hay que hacer) resaltada */}
                        {(ruta.length > 0 || ticket.accion) && (
                            <div className="mb-2.5 flex flex-wrap items-center gap-x-1 gap-y-1.5 text-xs font-medium text-slate-500">
                                {ruta.map((r, i) => (
                                    <span key={r + i} className="inline-flex items-center gap-1">
                                        {i > 0 && <ChevronRight className="w-3 h-3 text-slate-300" />}
                                        <span className="first-letter:uppercase lowercase">{r}</span>
                                    </span>
                                ))}
                                {ticket.accion && (
                                    <span className="inline-flex items-center gap-1">
                                        {ruta.length > 0 && <ChevronRight className="w-3 h-3 text-slate-300" />}
                                        <span className="rounded-full bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200 px-2.5 py-0.5 font-bold">
                                            {ticket.accion.nombre}
                                        </span>
                                    </span>
                                )}
                            </div>
                        )}
                        <h1 className="text-[1.65rem] sm:text-4xl font-black leading-[1.1] tracking-tight text-slate-900 break-words">
                            {ticket.titulo}
                        </h1>
                        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-500">
                            <span className="inline-flex items-center gap-1.5">
                                <User className="w-4 h-4 text-slate-400" />
                                <span className="font-semibold text-slate-800">{ticket.profiles?.full_name || 'Usuario'}</span>
                            </span>
                            <span className="inline-flex items-center gap-1.5" title={new Date(ticket.fecha_creacion).toLocaleString('es-CL')}>
                                <Clock className="w-4 h-4 text-slate-400" />
                                {fmtFechaCorta(ticket.fecha_creacion)} <span className="text-slate-400">({haceCuanto(ticket.fecha_creacion)})</span>
                            </span>
                            {ticket.restaurantes && (mapsUrl ? (
                                <a
                                    href={mapsUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Abrir en Google Maps"
                                    className="group inline-flex items-center gap-1.5 font-semibold text-indigo-600 hover:text-indigo-800 underline decoration-indigo-200 decoration-2 underline-offset-4 hover:decoration-indigo-500 transition-colors"
                                >
                                    <MapPin className="w-4 h-4" />
                                    {ticket.restaurantes.nombre_restaurante}
                                    <ArrowUpRight className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 transition" />
                                </a>
                            ) : (
                                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                                    <MapPin className="w-4 h-4 text-slate-400" />
                                    {ticket.restaurantes.nombre_restaurante}
                                </span>
                            ))}
                        </div>
                    </div>

                    {(canClose || canAssign || canCancel) && (
                        <div className="w-full lg:w-auto flex flex-col sm:flex-row lg:flex-col gap-2 shrink-0">
                            {canClose && (
                                <button
                                    type="button"
                                    onClick={() => setShowClose(true)}
                                    className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-sm shadow-emerald-600/20 hover:bg-emerald-700 active:scale-[0.98] transition"
                                >
                                    <FileCheck2 className="w-5 h-5" /> Generar acta y cerrar
                                </button>
                            )}
                            {canAssign && (
                                <button
                                    type="button"
                                    onClick={() => setShowAssign(true)}
                                    className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 active:scale-[0.98] transition"
                                >
                                    <UserPlus className="w-5 h-5" /> Asignar técnico
                                </button>
                            )}
                            {canCancel && (
                                <button
                                    type="button"
                                    onClick={() => setShowAnular(true)}
                                    className="flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 transition"
                                >
                                    <Ban className="w-3.5 h-3.5" /> Anular ticket
                                </button>
                            )}
                        </div>
                    )}
                </div>

                {/* Detalle de la solicitud */}
                <DetalleSolicitud ticket={ticket} currentUserId={currentUserId} terminal={terminal} />

                {/* Fila 3: franja de datos clave */}
                <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 rounded-2xl bg-white ring-1 ring-slate-200 divide-slate-200/70 [&>*]:p-3.5 sm:[&>*]:p-4 [&>*:nth-child(odd)]:border-r [&>*:nth-child(-n+2)]:border-b lg:[&>*]:!border-b-0 lg:[&>*:not(:last-child)]:border-r border-slate-200/70">
                    <Dato label="Técnico a cargo">
                        <span className="flex items-center gap-2 min-w-0">
                            <span className={`h-7 w-7 shrink-0 rounded-full flex items-center justify-center text-xs font-black ${ticket.agente?.full_name ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-400'}`}>
                                {ticket.agente?.full_name?.charAt(0).toUpperCase() || '?'}
                            </span>
                            <span className="truncate">{ticket.agente?.full_name || 'Sin asignar'}</span>
                        </span>
                    </Dato>
                    <Dato label="Respuesta" icon={Zap}>
                        {respuesta ?? <span className="text-slate-400 font-semibold">Esperando técnico</span>}
                    </Dato>
                    <Dato label={resolucion ? 'Resolución' : 'Tiempo abierto'} icon={Timer}>
                        {resolucion ?? fmtDuracion(Date.now() - creado)}
                    </Dato>
                    <Dato label="Avance">
                        <Recorrido estado={ticket.estado} hitos={{ creado: ticket.fecha_creacion, ...hitos }} />
                    </Dato>
                </div>

                {(ticket.estado === 'programado' && ticket.fecha_programada) && (
                    <div className="mt-3 inline-flex items-center gap-2 rounded-xl bg-purple-50 px-3 py-2 text-xs font-semibold text-purple-800">
                        <Calendar className="w-4 h-4" />
                        Visita programada para el {new Intl.DateTimeFormat('es-CL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(ticket.fecha_programada))}
                    </div>
                )}
                {pendienteMotivo && (
                    <div className="mt-3 flex items-start gap-2 rounded-xl bg-orange-50 px-3 py-2 text-xs text-orange-800">
                        <Clock className="w-4 h-4 shrink-0 mt-0.5" />
                        <span><span className="font-bold">En pausa:</span> {pendienteMotivo}</span>
                    </div>
                )}
            </div>

            {tieneActa && <ActaStub ticket={ticket} inventarioTicket={inventarioTicket} ayudantesNombres={ayudantesNombres} />}

            {showAnular && <AnularTicketModal ticketId={ticket.id} onClose={() => setShowAnular(false)} />}
            {canClose && (
                <CloseTicketModal
                    isOpen={showClose}
                    onClose={() => setShowClose(false)}
                    ticket={ticket}
                    materiales={inventarioTicket}
                    agents={agents}
                    currentUserId={currentUserId}
                    onConfirm={async (notas, firmaCliente, firmaTecnico, receptorNombre, latitud, longitud, ayudantes) => {
                        const result = await closeTicketWithActaAction(ticket.id, notas, firmaCliente, firmaTecnico, receptorNombre, latitud, longitud, ayudantes);
                        if (result.error) throw new Error(result.error);
                        setShowClose(false);
                        router.refresh();
                    }}
                />
            )}
            {showAssign && (
                <AssignAgentModal
                    ticketId={ticket.id}
                    agents={agents}
                    onClose={() => setShowAssign(false)}
                    onDone={() => { setShowAssign(false); router.refresh(); }}
                />
            )}
        </section>
    );
}

// ─── Detalle de la solicitud (descripción + adjuntos, editable en tickets hijos) ───
function DetalleSolicitud({ ticket, currentUserId, terminal }: { ticket: any; currentUserId: string; terminal: boolean }) {
    const router = useRouter();
    const textoRef = useRef<HTMLDivElement>(null);
    const [expandido, setExpandido] = useState(false);
    const [largo, setLargo] = useState(false);
    const [editando, setEditando] = useState(false);
    const [texto, setTexto] = useState(ticket.descripcion || '');
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const puedeEditar = !!ticket.ticket_padre_id && ticket.agente_asignado_id === currentUserId && !terminal;

    useEffect(() => {
        const el = textoRef.current;
        if (el) setLargo(el.scrollHeight > el.clientHeight + 4);
    }, [ticket.descripcion, editando]);

    const vacio = !(ticket.descripcion || '').replace(/(<([^>]+)>)/gi, '').trim();
    if (vacio && !ticket.adjuntos?.length && !puedeEditar) return null;

    return (
        <div className="mt-5 rounded-2xl bg-[#f4f6fb] ring-1 ring-[#e3e8f3] px-4 py-3.5 sm:px-5">
            <div className="flex items-center gap-2">
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <AlignLeft className="w-3.5 h-3.5" /> Detalle de la solicitud
                </p>
                {puedeEditar && !editando && (
                    <button
                        type="button"
                        onClick={() => setEditando(true)}
                        className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition"
                    >
                        <Pencil className="w-3.5 h-3.5" /> Editar
                    </button>
                )}
            </div>

            {editando ? (
                <div className="mt-2">
                    <textarea
                        value={texto}
                        onChange={(e) => setTexto(e.target.value)}
                        rows={5}
                        className="w-full text-sm p-3 rounded-xl ring-1 ring-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700"
                        placeholder="Describe el trabajo de este ticket…"
                    />
                    {error && <p className="text-xs font-semibold text-rose-600 mt-1">{error}</p>}
                    <div className="flex justify-end gap-2 mt-2">
                        <button
                            type="button"
                            onClick={() => { setEditando(false); setTexto(ticket.descripcion || ''); setError(null); }}
                            disabled={guardando}
                            className="px-4 py-2 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl"
                        >
                            Cancelar
                        </button>
                        <button
                            type="button"
                            onClick={async () => {
                                if (!texto.trim()) return;
                                setGuardando(true);
                                const result = await updateChildTicketDescription(ticket.id, texto);
                                setGuardando(false);
                                if (result?.error) setError(result.error);
                                else { setEditando(false); router.refresh(); }
                            }}
                            disabled={guardando}
                            className="px-4 py-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl"
                        >
                            {guardando ? 'Guardando…' : 'Guardar cambios'}
                        </button>
                    </div>
                </div>
            ) : (
                <>
                    {!vacio && (
                        <div className="relative mt-1.5">
                            <div
                                ref={textoRef}
                                className={`text-[15px] leading-relaxed text-slate-700 prose prose-sm max-w-none break-words [&_p]:my-1 [&_p:first-child]:mt-0 ${expandido ? '' : 'max-h-[7.5rem] overflow-hidden'}`}
                                dangerouslySetInnerHTML={{ __html: ticket.descripcion }}
                            />
                            {largo && !expandido && <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#f4f6fb] to-transparent" />}
                        </div>
                    )}
                    {largo && (
                        <button
                            type="button"
                            onClick={() => setExpandido(e => !e)}
                            className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-800"
                        >
                            {expandido ? 'Ver menos' : 'Ver todo'}
                            <ChevronDown className={`w-3.5 h-3.5 transition ${expandido ? 'rotate-180' : ''}`} />
                        </button>
                    )}
                    {ticket.adjuntos?.length > 0 && <Adjuntos urls={ticket.adjuntos} compact />}
                    {ticket.descripcion_editada && (
                        <p className="mt-2 italic text-[10px] text-slate-400">
                            Actualizado por {ticket.modificado_por || 'Técnico'} · {fmtFechaCorta(ticket.fecha_modificacion || ticket.actualizado_en)}
                        </p>
                    )}
                </>
            )}
        </div>
    );
}

function Dato({ label, icon: Icon, children }: { label: string; icon?: any; children: React.ReactNode }) {
    return (
        <div className="min-w-0">
            <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {Icon && <Icon className="w-3 h-3" />} {label}
            </p>
            <div className="mt-1.5 text-sm sm:text-[15px] font-bold text-slate-900 tabular-nums">{children}</div>
        </div>
    );
}

// ─── Avance: 4 puntos conectados ────────────────────────────────────────────
function Recorrido({ estado, hitos }: { estado: string; hitos: { creado: string; asignado?: string; enCurso?: string; cierre?: string } }) {
    if (estado === 'anulado') {
        return <span className="inline-flex items-center gap-1 text-rose-600"><X className="w-4 h-4" /> Anulado</span>;
    }
    const reached: Record<string, number> = { esperando_agente: 0, abierto: 1, pendiente: 2, programado: 2, en_progreso: 2, resuelto: 3, cerrado: 3 };
    const nivel = reached[estado] ?? 0;
    const labels = ['Creado', 'Asignado', estado === 'programado' ? 'Programado' : estado === 'pendiente' ? 'En pausa' : 'En curso', 'Cerrado'];
    const fechas = [hitos.creado, hitos.asignado, hitos.enCurso, hitos.cierre];
    return (
        <div>
            <div className="flex items-center">
                {labels.map((l, i) => {
                    const done = i < nivel || (i === nivel && i === 3);
                    const current = i === nivel && !done;
                    return (
                        <div key={l} className="flex items-center flex-1 last:flex-none">
                            <span
                                title={`${l}${fechas[i] && (done || current) ? ` · ${fmtFechaCorta(fechas[i])}` : ''}`}
                                className={`relative h-3.5 w-3.5 shrink-0 rounded-full flex items-center justify-center ${done ? 'bg-emerald-500' : current ? 'bg-indigo-500' : 'bg-slate-200'}`}
                            >
                                {current && <span className="absolute inset-0 rounded-full bg-indigo-400 animate-ping opacity-50" />}
                                {done && <Check className="w-2.5 h-2.5 text-white" strokeWidth={4} />}
                            </span>
                            {i < 3 && <span className={`h-0.5 flex-1 mx-0.5 rounded-full ${i < nivel ? 'bg-emerald-400' : 'bg-slate-200'}`} />}
                        </div>
                    );
                })}
            </div>
            <p className="mt-1.5 text-xs font-bold text-slate-700">{labels[Math.min(nivel, 3)]}</p>
        </div>
    );
}

// ─── Acta: talón de servicio con descarga animada ───────────────────────────
// Efecto sobrio al descargar: el botón se "llena" como una barra de progreso,
// la flecha baja y termina en un check; el documento de la izquierda recibe un sello.
function ActaStub({ ticket, inventarioTicket, ayudantesNombres }: { ticket: any; inventarioTicket: any[]; ayudantesNombres: string[] }) {
    const btnRef = useRef<HTMLDivElement>(null);
    const docRef = useRef<HTMLSpanElement>(null);
    const [fase, setFase] = useState<'idle' | 'bajando' | 'ok'>('idle');

    const animar = () => {
        if (fase !== 'idle') return;
        // Solo cuando el PDF ya está listo (el enlace tiene href)
        if (!btnRef.current?.querySelector('a')?.getAttribute('href')) return;
        const reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        setFase(reducir ? 'ok' : 'bajando');
        if (!reducir) {
            setTimeout(() => setFase('ok'), 850);
            docRef.current?.animate(
                [{ transform: 'rotate(-4deg) translateY(0)' }, { transform: 'rotate(0deg) translateY(4px)' }, { transform: 'rotate(-4deg) translateY(0)' }],
                { duration: 850, easing: 'ease-in-out' }
            );
        }
        setTimeout(() => setFase('idle'), 3000);
    };

    const listo = fase === 'ok';

    return (
        <div className="relative">
            {/* Perforación tipo talón */}
            <div aria-hidden className="absolute -top-3 -left-3 h-6 w-6 rounded-full bg-brand-bg-base ring-1 ring-slate-200" />
            <div aria-hidden className="absolute -top-3 -right-3 h-6 w-6 rounded-full bg-brand-bg-base ring-1 ring-slate-200" />
            <div className="border-t-2 border-dashed border-slate-200 mx-4" />

            <div className="relative px-4 sm:px-7 py-5 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 bg-gradient-to-r from-emerald-50/60 via-white to-white">
                <div className="flex items-center gap-4 min-w-0 flex-1">
                    <div className="relative shrink-0">
                        <span ref={docRef} className="relative h-14 w-12 rounded-xl bg-white ring-1 ring-emerald-200 shadow-sm flex flex-col items-center justify-center gap-0.5 rotate-[-4deg]">
                            <FileCheck2 className="w-5 h-5 text-emerald-600" />
                            <span className="text-[8px] font-black text-emerald-700 tracking-wider">PDF</span>
                        </span>
                        {/* Sello al terminar la descarga */}
                        <span
                            aria-hidden
                            className={`absolute -bottom-1.5 -right-2 h-6 w-6 rounded-full bg-emerald-600 text-white ring-2 ring-white flex items-center justify-center transition-all duration-300 ${listo ? 'opacity-100 scale-100' : 'opacity-0 scale-50'}`}
                        >
                            <Check className="w-3.5 h-3.5" strokeWidth={3} />
                        </span>
                    </div>
                    <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">Trabajo terminado</p>
                        <p className="text-base sm:text-lg font-black text-slate-900 leading-tight">Acta de servicio firmada</p>
                        <p className="mt-1 text-xs text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1">
                            {ticket.receptor_nombre && <span className="inline-flex items-center gap-1"><PenLine className="w-3.5 h-3.5" /> Recibió <b className="text-slate-700">{ticket.receptor_nombre}</b></span>}
                            {ticket.fecha_resolucion && <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {fmtFechaCorta(ticket.fecha_resolucion)}</span>}
                            {ticket.latitud_cierre !== null && ticket.latitud_cierre !== undefined && ticket.latitud_cierre !== 0 && (
                                <a
                                    href={`https://www.google.com/maps/search/?api=1&query=${ticket.latitud_cierre},${ticket.longitud_cierre}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline"
                                >
                                    <ShieldCheck className="w-3.5 h-3.5" /> Ubicación verificada
                                </a>
                            )}
                        </p>
                    </div>
                </div>

                <div ref={btnRef} onClickCapture={animar} className="shrink-0">
                    <PDFDownloadLink
                        key={ticket.estado + (ticket.receptor_nombre || '') + (inventarioTicket?.length || 0)}
                        document={<ActaCierrePDF ticket={ticket} materiales={inventarioTicket} notas={ticket.notas_cierre || ''} firmaClienteUrl={ticket.firma_cliente} firmaTecnicoUrl={ticket.firma_tecnico || ''} agenteNombre={ticket.agente?.full_name || 'Técnico'} ayudantesNombres={ayudantesNombres} />}
                        fileName={`Acta_Servicio_NC-${ticket.numero_ticket}.pdf`}
                        className="group relative overflow-hidden w-full sm:w-[230px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-6 py-3.5 text-sm font-bold text-white shadow-sm transition active:scale-[0.98]"
                    >
                        {/* @ts-ignore */}
                        {({ loading }) => (
                            <>
                                {/* Barra que llena el botón mientras "baja" el acta */}
                                <span
                                    aria-hidden
                                    className={`absolute inset-y-0 left-0 bg-white/15 ease-out ${fase === 'idle' ? 'w-0 transition-none' : 'w-full transition-[width] duration-[850ms]'}`}
                                />
                                <span className="relative inline-flex items-center gap-2">
                                    {loading ? (
                                        <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Preparando acta…</>
                                    ) : listo ? (
                                        <><Check className="w-5 h-5" strokeWidth={3} /> Acta descargada</>
                                    ) : fase === 'bajando' ? (
                                        <><span className="relative h-5 w-5 overflow-hidden"><Download className="absolute inset-0 w-5 h-5 animate-[bajar_0.85s_ease-in-out]" /></span> Descargando…</>
                                    ) : (
                                        <><Download className="w-5 h-5 transition group-hover:translate-y-0.5" /> Descargar acta PDF</>
                                    )}
                                </span>
                            </>
                        )}
                    </PDFDownloadLink>
                </div>
            </div>
            <style>{`@keyframes bajar{0%{transform:translateY(0)}45%{transform:translateY(120%)}46%{transform:translateY(-120%)}100%{transform:translateY(0)}}`}</style>
        </div>
    );
}


// ─── Modal asignar técnico (admin) ──────────────────────────────────────────
function AssignAgentModal({ ticketId, agents, onClose, onDone }: { ticketId: string; agents: { id: string; full_name: string }[]; onClose: () => void; onDone: () => void }) {
    const [q, setQ] = useState('');
    const [selected, setSelected] = useState<{ id: string; full_name: string } | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const lista = agents.filter(a => a.full_name?.toLowerCase().includes(q.toLowerCase()));

    const confirmar = async () => {
        if (!selected) return;
        setSaving(true); setError(null);
        const res = await updateTicketPropertiesAction(ticketId, { agente_asignado_id: selected.id, estado: 'abierto' } as any);
        setSaving(false);
        if (res?.error) setError(res.error); else onDone();
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4">
            <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => !saving && onClose()} />
            <div className="relative w-full sm:max-w-md bg-white text-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden">
                <div className="p-5 pb-3">
                    <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />
                    <h3 className="text-lg font-black">Asignar técnico</h3>
                    <div className="mt-3 flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2.5">
                        <Search className="w-4 h-4 text-slate-400" />
                        <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar técnico…" className="flex-1 bg-transparent text-sm outline-none" />
                    </div>
                </div>
                <div className="max-h-[50vh] overflow-y-auto px-3 pb-3">
                    {lista.map(a => (
                        <button
                            key={a.id}
                            type="button"
                            onClick={() => setSelected(a)}
                            className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${selected?.id === a.id ? 'bg-indigo-50 ring-1 ring-indigo-200' : 'hover:bg-slate-50'}`}
                        >
                            <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-400 to-violet-500 text-white text-sm font-black flex items-center justify-center">{a.full_name?.charAt(0).toUpperCase()}</span>
                            <span className="flex-1 text-sm font-semibold">{a.full_name}</span>
                            {selected?.id === a.id && <Check className="w-4 h-4 text-indigo-600" strokeWidth={3} />}
                        </button>
                    ))}
                    {lista.length === 0 && <p className="text-center text-sm text-slate-500 py-6">Sin resultados</p>}
                </div>
                {error && <p className="px-5 pb-2 text-xs font-semibold text-rose-600">{error}</p>}
                <div className="flex gap-2 p-4 bg-slate-50 border-t border-slate-100">
                    <button type="button" onClick={onClose} disabled={saving} className="flex-1 rounded-xl border border-slate-300 py-3 text-sm font-bold text-slate-700 hover:bg-white">Cancelar</button>
                    <button type="button" onClick={confirmar} disabled={!selected || saving} className="flex-1 rounded-xl bg-indigo-600 py-3 text-sm font-black text-white disabled:opacity-40 hover:bg-indigo-700">
                        {saving ? 'Asignando…' : 'Asignar'}
                    </button>
                </div>
            </div>
        </div>
    );
}
