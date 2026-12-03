'use client';

import { useMemo, useState } from 'react';
import {
    ClipboardPen, PackageCheck, Undo2, Boxes, Banknote, Check, X, Clock, PenLine, Inbox, ShieldCheck,
} from 'lucide-react';
import { extractComentario, extractReservaLineas, getMaterialEventKind, parseViatico } from './materialEvents';

type Estado = 'pendiente' | 'aprobada' | 'rechazada' | 'registrada';
type Kind = 'materiales' | 'devolucion' | 'reserva' | 'viatico';

interface Linea { texto: string; cantidad?: number; familia?: string | null; sn?: string | null }

interface Entry {
    id: string;
    kind: Kind;
    estado: Estado;
    fecha: string;
    solicitante: string;
    gestor?: string | null;
    gestionadoEn?: string | null;
    lineas: Linea[];
    comentario?: string | null;
    motivo?: string | null;
    motivoRechazo?: string | null;
    urlFirma?: string | null;
    monto?: number;
}

interface Props {
    solicitudes: any[];
    devoluciones: any[];
    eventMessages: any[];
    canSolicitar: boolean;
    onSolicitar: () => void;
}

// Diseño sobrio: todo en grises; el color solo vive en un punto pequeño de estado.
const KIND_META: Record<Kind, { label: string; icon: any }> = {
    materiales: { label: 'Solicitud de materiales', icon: PackageCheck },
    devolucion: { label: 'Devolución a bodega', icon: Undo2 },
    reserva: { label: 'Asignación directa', icon: Boxes },
    viatico: { label: 'Viático', icon: Banknote },
};

const ESTADO_META: Record<Estado, { label: string; dot: string }> = {
    pendiente: { label: 'Pendiente', dot: 'bg-amber-500' },
    aprobada: { label: 'Aprobada', dot: 'bg-emerald-500' },
    rechazada: { label: 'Rechazada', dot: 'bg-rose-500' },
    registrada: { label: 'Asignado', dot: 'bg-slate-400' },
};

function EstadoTag({ estado }: { estado: Estado }) {
    const est = ESTADO_META[estado];
    return (
        <span className="shrink-0 inline-flex items-center gap-1.5 rounded-md bg-white ring-1 ring-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
            <span className={`h-1.5 w-1.5 rounded-full ${est.dot}`} />
            {est.label}
        </span>
    );
}

const fmtFecha = (d?: string | null) =>
    d ? new Date(d).toLocaleString('es-CL', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';

const haceCuanto = (d: string) => {
    const min = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000));
    if (min < 1) return 'recién';
    if (min < 60) return `hace ${min} min`;
    const h = Math.round(min / 60);
    if (h < 24) return `hace ${h} h`;
    const dias = Math.round(h / 24);
    return `hace ${dias} día${dias !== 1 ? 's' : ''}`;
};

function buildEntries(solicitudes: any[], devoluciones: any[], eventMessages: any[]): Entry[] {
    const entries: Entry[] = [];

    // Comentarios de aprobación (solo viven en el mensaje): se asocian a la
    // solicitud cuya hora de gestión es la más cercana (máx. 5 min).
    const aprobMsgs = eventMessages.filter(m => getMaterialEventKind(m) === 'solicitud_aprobada');
    const devMsgs = eventMessages.filter(m => getMaterialEventKind(m) === 'devolucion_aprobada');
    const takeComentario = (pool: any[], fecha?: string | null) => {
        if (!fecha) return null;
        const t = new Date(fecha).getTime();
        let best: any = null; let bestDiff = 5 * 60 * 1000;
        for (const m of pool) {
            const diff = Math.abs(new Date(m.creado_en).getTime() - t);
            if (diff <= bestDiff) { best = m; bestDiff = diff; }
        }
        if (!best) return null;
        pool.splice(pool.indexOf(best), 1);
        return extractComentario(best.mensaje || '');
    };

    for (const s of solicitudes) {
        entries.push({
            id: `sol-${s.id}`,
            kind: 'materiales',
            estado: s.estado,
            fecha: s.creado_en,
            solicitante: s.tecnico?.full_name || 'Técnico',
            gestor: s.bodeguero?.full_name,
            gestionadoEn: s.gestionado_en,
            motivoRechazo: s.motivo_rechazo,
            urlFirma: s.url_firma,
            comentario: s.estado === 'aprobada' ? takeComentario(aprobMsgs, s.gestionado_en) : null,
            lineas: (s.solicitud_items || []).map((it: any) => ({
                texto: it.inventario?.modelo || 'Material',
                cantidad: it.cantidad,
                familia: it.inventario?.familia,
                sn: it.inventario?.es_serializado ? it.inventario?.numero_serie : null,
            })),
        });
    }

    for (const d of devoluciones) {
        entries.push({
            id: `dev-${d.id}`,
            kind: 'devolucion',
            estado: d.estado,
            fecha: d.creado_en,
            solicitante: d.tecnico?.full_name || 'Técnico',
            gestor: d.bodeguero?.full_name,
            gestionadoEn: d.gestionado_en,
            motivo: d.motivo,
            motivoRechazo: d.motivo_rechazo,
            urlFirma: d.url_firma,
            comentario: d.estado === 'aprobada' ? takeComentario(devMsgs, d.gestionado_en) : null,
            lineas: [{
                texto: d.inventario?.modelo || 'Material',
                cantidad: d.cantidad,
                familia: d.inventario?.familia,
                sn: d.inventario?.es_serializado ? d.inventario?.numero_serie : null,
            }],
        });
    }

    for (const m of eventMessages) {
        const kind = getMaterialEventKind(m);
        if (kind === 'material_reservado') {
            entries.push({
                id: `msg-${m.id}`,
                kind: 'reserva',
                estado: 'registrada',
                fecha: m.creado_en,
                solicitante: m.profiles?.full_name || 'Systel',
                lineas: extractReservaLineas(m.mensaje || '').map(texto => ({ texto })),
            });
        } else if (kind === 'viatico') {
            const v = parseViatico(m.mensaje || '');
            entries.push({
                id: `msg-${m.id}`,
                kind: 'viatico',
                estado: 'registrada',
                fecha: m.creado_en,
                solicitante: m.profiles?.full_name || 'Systel',
                monto: v?.monto,
                comentario: v?.comentario || null,
                lineas: [],
            });
        }
    }

    return entries.sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
}

type Filtro = 'todo' | 'pendiente' | Kind;

export default function TicketSolicitudesPanel({ solicitudes, devoluciones, eventMessages, canSolicitar, onSolicitar }: Props) {
    const entries = useMemo(() => buildEntries(solicitudes, devoluciones, [...eventMessages]), [solicitudes, devoluciones, eventMessages]);
    const [filtro, setFiltro] = useState<Filtro>('todo');

    const flujo = entries.filter(e => e.kind === 'materiales' || e.kind === 'devolucion');
    const stats = {
        pendientes: flujo.filter(e => e.estado === 'pendiente').length,
        aprobadas: flujo.filter(e => e.estado === 'aprobada').length,
        rechazadas: flujo.filter(e => e.estado === 'rechazada').length,
        unidades: entries
            .filter(e => e.kind === 'materiales' && e.estado === 'aprobada')
            .reduce((s, e) => s + e.lineas.reduce((a, l) => a + (l.cantidad || 0), 0), 0),
    };

    const chips: { id: Filtro; label: string; count: number }[] = [
        { id: 'todo', label: 'Todo', count: entries.length },
        { id: 'pendiente', label: 'Pendientes', count: stats.pendientes },
        { id: 'materiales', label: 'Materiales', count: entries.filter(e => e.kind === 'materiales').length },
        { id: 'devolucion', label: 'Devoluciones', count: entries.filter(e => e.kind === 'devolucion').length },
        { id: 'reserva', label: 'Asignaciones', count: entries.filter(e => e.kind === 'reserva').length },
        { id: 'viatico', label: 'Viáticos', count: entries.filter(e => e.kind === 'viatico').length },
    ];
    const chipsVisibles = chips.filter(c => c.id === 'todo' || c.count > 0);

    const visibles = entries.filter(e =>
        filtro === 'todo' ? true : filtro === 'pendiente' ? e.estado === 'pendiente' : e.kind === filtro
    );

    return (
        <div className="p-3 sm:p-6 space-y-4 sm:space-y-5">
            {/* Cabecera con resumen */}
            <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                            <ShieldCheck className="w-3.5 h-3.5" /> Solo equipo Systel
                        </p>
                        <h3 className="text-lg sm:text-xl font-black text-slate-900 mt-0.5">Solicitudes y aprobaciones</h3>
                        <p className="text-xs text-slate-500 mt-0.5">Lo que se pidió a bodega para este ticket y cómo se resolvió.</p>
                    </div>
                    {canSolicitar && (
                        <button
                            type="button"
                            onClick={onSolicitar}
                            className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-3 sm:py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold shadow-sm hover:bg-indigo-700 active:scale-[0.98] transition"
                        >
                            <ClipboardPen className="w-4 h-4" /> Solicitar materiales
                        </button>
                    )}
                </div>

                <div className="grid grid-cols-4 mt-4 rounded-xl bg-white ring-1 ring-slate-200 divide-x divide-slate-100">
                    {[
                        { label: 'Pendientes', value: stats.pendientes, dot: 'bg-amber-500' },
                        { label: 'Aprobadas', value: stats.aprobadas, dot: 'bg-emerald-500' },
                        { label: 'Rechazadas', value: stats.rechazadas, dot: 'bg-rose-500' },
                        { label: 'Unid. despachadas', value: stats.unidades, dot: null },
                    ].map(s => (
                        <div key={s.label} className="min-w-0 px-2 py-2.5 sm:px-4 sm:py-3">
                            <div className="text-xl sm:text-2xl font-black tabular-nums text-slate-900">{s.value}</div>
                            <div className="flex items-start gap-1 sm:gap-1.5 text-[9px] sm:text-[10px] font-bold uppercase tracking-wide sm:tracking-wider text-slate-400 break-words leading-tight mt-0.5">
                                {s.dot && <span className={`mt-[3px] h-1.5 w-1.5 shrink-0 rounded-full ${s.dot}`} />}
                                {s.label}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {entries.length === 0 ? (
                <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white py-12 px-6 text-center">
                    <div className="mx-auto h-14 w-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
                        <Inbox className="w-7 h-7" />
                    </div>
                    <h4 className="text-sm font-bold text-slate-800">Aún no hay solicitudes en este ticket</h4>
                    <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                        Aquí aparecerán los materiales que pida el técnico, las devoluciones y lo que apruebe o rechace bodega.
                    </p>
                </div>
            ) : (
                <>
                    {/* Filtros */}
                    <div className="-mx-3 sm:mx-0 px-3 sm:px-0 flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pb-1">
                        {chipsVisibles.map(c => (
                            <button
                                key={c.id}
                                type="button"
                                onClick={() => setFiltro(c.id)}
                                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ring-1 transition ${filtro === c.id
                                    ? 'bg-slate-100 text-slate-900 ring-slate-300'
                                    : 'bg-white text-slate-500 ring-slate-200 hover:ring-slate-300 hover:text-slate-700'}`}
                            >
                                {c.label}
                                <span className={`tabular-nums rounded-full px-1.5 text-[10px] ${filtro === c.id ? 'bg-white text-slate-700' : 'bg-slate-100 text-slate-500'}`}>{c.count}</span>
                            </button>
                        ))}
                    </div>

                    {/* Línea de tiempo */}
                    <ol className="relative space-y-3 sm:space-y-4">
                        <span aria-hidden className="absolute left-[15px] sm:left-[19px] top-2 bottom-2 w-px bg-slate-200" />
                        {visibles.map(e => <EntryCard key={e.id} e={e} />)}
                        {visibles.length === 0 && (
                            <li className="pl-11 sm:pl-14 text-xs text-slate-500 py-6">No hay elementos con este filtro.</li>
                        )}
                    </ol>
                </>
            )}
        </div>
    );
}

function Stepper({ e }: { e: Entry }) {
    const fin = e.kind === 'devolucion' ? 'Reingresada' : 'Despachada';
    const steps = ['Solicitada', 'Bodega', fin];
    const stateOf = (i: number): 'done' | 'active' | 'fail' | 'idle' => {
        if (i === 0) return 'done';
        if (e.estado === 'aprobada') return 'done';
        if (e.estado === 'pendiente') return i === 1 ? 'active' : 'idle';
        if (e.estado === 'rechazada') return i === 1 ? 'fail' : 'idle';
        return 'idle';
    };
    return (
        <div className="flex items-center gap-1.5 sm:gap-2 mt-3">
            {steps.map((label, i) => {
                const st = stateOf(i);
                const dot = st === 'done' ? 'bg-emerald-500 text-white'
                    : st === 'active' ? 'bg-amber-400 text-white ring-4 ring-amber-100'
                        : st === 'fail' ? 'bg-rose-500 text-white'
                            : 'bg-slate-100 text-slate-400';
                return (
                    <div key={label} className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 last:flex-none">
                        <div className="flex items-center gap-1.5 min-w-0">
                            <span className={`h-5 w-5 shrink-0 rounded-full flex items-center justify-center ${dot}`}>
                                {st === 'done' ? <Check className="w-3 h-3" strokeWidth={3} />
                                    : st === 'fail' ? <X className="w-3 h-3" strokeWidth={3} />
                                        : st === 'active' ? <Clock className="w-3 h-3" strokeWidth={3} />
                                            : <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />}
                            </span>
                            <span className={`text-[10px] sm:text-[11px] font-bold truncate ${st === 'idle' ? 'text-slate-400' : st === 'fail' ? 'text-rose-600' : 'text-slate-700'}`}>{label}</span>
                        </div>
                        {i < steps.length - 1 && (
                            <span className={`h-0.5 flex-1 min-w-[8px] rounded-full ${stateOf(i + 1) === 'done' ? 'bg-emerald-400' : stateOf(i + 1) === 'fail' ? 'bg-rose-300' : 'bg-slate-200'}`} />
                        )}
                    </div>
                );
            })}
        </div>
    );
}

function EntryCard({ e }: { e: Entry }) {
    const meta = KIND_META[e.kind];
    const Icon = meta.icon;
    const unidades = e.lineas.reduce((s, l) => s + (l.cantidad || 0), 0);

    const verbo = e.kind === 'materiales' ? 'solicitó' : e.kind === 'devolucion' ? 'devolvió' : 'asignó';

    return (
        <li className="relative pl-11 sm:pl-14">
            <span className="absolute left-0 top-3 h-8 w-8 sm:h-10 sm:w-10 rounded-xl bg-white ring-1 ring-slate-200 text-slate-500 flex items-center justify-center shadow-[0_0_0_4px_white]">
                <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
            </span>

            <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-3.5 sm:p-4">
                    <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{meta.label}</p>
                            <p className="text-sm text-slate-800 mt-0.5">
                                <span className="font-bold">{e.solicitante}</span>{' '}
                                <span className="text-slate-500">
                                    {e.kind === 'viatico' ? 'asignó un viático' : `${verbo} ${e.lineas.length} ${e.lineas.length === 1 ? 'ítem' : 'ítems'}${unidades > 0 ? ` · ${unidades} unid.` : ''}`}
                                </span>
                            </p>
                            <p className="text-[11px] text-slate-400 mt-0.5">{fmtFecha(e.fecha)} · {haceCuanto(e.fecha)}</p>
                        </div>
                        <EstadoTag estado={e.estado} />
                    </div>

                    {(e.kind === 'materiales' || e.kind === 'devolucion') && <Stepper e={e} />}

                    {e.kind === 'viatico' && e.monto !== undefined && (
                        <p className="mt-3 text-2xl font-black text-slate-900 tabular-nums">${e.monto.toLocaleString('es-CL')}</p>
                    )}

                    {e.lineas.length > 0 && (
                        <ul className="mt-3 divide-y divide-slate-100 rounded-xl bg-slate-50 ring-1 ring-slate-100">
                            {e.lineas.map((l, i) => (
                                <li key={i} className="flex items-center gap-3 px-3 py-2">
                                    {l.cantidad !== undefined && (
                                        <span className="shrink-0 min-w-[2.25rem] text-center rounded-lg bg-white ring-1 ring-slate-200 px-1.5 py-0.5 text-xs font-black text-slate-800 tabular-nums">×{l.cantidad}</span>
                                    )}
                                    <div className="min-w-0 flex-1">
                                        <p className="text-[13px] font-semibold text-slate-800 truncate">{l.texto}</p>
                                        {(l.familia || l.sn) && (
                                            <p className="text-[10px] text-slate-400 uppercase tracking-wide truncate">
                                                {l.familia}{l.familia && l.sn ? ' · ' : ''}{l.sn && <span className="font-mono normal-case text-slate-600">SN {l.sn}</span>}
                                            </p>
                                        )}
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}

                    {e.motivo && (
                        <p className="mt-3 text-xs text-slate-600"><span className="font-bold text-slate-700">Motivo:</span> {e.motivo}</p>
                    )}
                    {e.kind === 'viatico' && e.comentario && (
                        <p className="mt-2 text-xs text-slate-500 italic">“{e.comentario}”</p>
                    )}
                </div>

                {/* Resolución */}
                {e.estado === 'pendiente' && (
                    <div className="px-3.5 sm:px-4 py-2.5 bg-slate-50 border-t border-slate-100 text-xs font-semibold text-slate-600 flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 shrink-0 text-amber-500" /> Esperando revisión de bodega · {haceCuanto(e.fecha).replace('hace ', '')}
                    </div>
                )}
                {e.estado === 'aprobada' && e.kind !== 'viatico' && (e.gestor || e.comentario || e.urlFirma) && (
                    <div className="px-3.5 sm:px-4 py-2.5 bg-slate-50 border-t border-slate-100 text-xs text-slate-700 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <Check className="w-3.5 h-3.5 shrink-0 text-emerald-600" strokeWidth={3} />
                            <span className="font-semibold">Aprobada{e.gestor ? ` por ${e.gestor}` : ''}</span>
                            {e.gestionadoEn && <span className="text-slate-400">· {fmtFecha(e.gestionadoEn)}</span>}
                            {e.urlFirma && (
                                <a href={e.urlFirma} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline">
                                    <PenLine className="w-3.5 h-3.5" /> Ver firma
                                </a>
                            )}
                        </div>
                        {e.comentario && <p className="text-slate-600 pl-5">“{e.comentario}”</p>}
                    </div>
                )}
                {e.estado === 'rechazada' && (
                    <div className="px-3.5 sm:px-4 py-2.5 bg-slate-50 border-t border-slate-100 text-xs text-slate-700 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2">
                            <X className="w-3.5 h-3.5 shrink-0 text-rose-600" strokeWidth={3} />
                            <span className="font-semibold">Rechazada{e.gestor ? ` por ${e.gestor}` : ''}</span>
                            {e.gestionadoEn && <span className="text-slate-400">· {fmtFecha(e.gestionadoEn)}</span>}
                        </div>
                        {e.motivoRechazo && <p className="pl-5 text-slate-600"><span className="font-semibold text-slate-700">Motivo:</span> {e.motivoRechazo}</p>}
                    </div>
                )}
            </div>
        </li>
    );
}
