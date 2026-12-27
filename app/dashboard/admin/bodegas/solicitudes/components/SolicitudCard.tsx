'use client';

import React, { useState } from 'react';
import {
    CheckCircle2, XCircle, Clock, Hash, Layers,
    ChevronRight, User, TicketIcon, AlertTriangle, ShieldCheck, FolderKanban, Sparkles,
} from 'lucide-react';
import { rechazarSolicitudAction } from '../actions';
import { ModalAprobar, ModalRechazar, VisorFirmaModal } from './SolicitudModals';
import { ESTADO_CONFIG, formatHora, isWaitingLong, timeAgo, type Bodega, type Solicitud } from './types';

export function SolicitudCard({
    solicitud,
    bodegasCentrales,
    isNew = false,
    onRefresh,
    onDismissNew,
}: {
    solicitud: Solicitud;
    bodegasCentrales: Bodega[];
    isNew?: boolean;
    onRefresh: () => void;
    onDismissNew?: (id: string) => void;
}) {
    const [modalAprobar, setModalAprobar] = useState(false);
    const [modalRechazar, setModalRechazar] = useState(false);
    const [modalFirma, setModalFirma] = useState(false);

    const cfg = ESTADO_CONFIG[solicitud.estado] ?? ESTADO_CONFIG.pendiente;
    const isPending = solicitud.estado === 'pendiente';
    const isProyecto = solicitud.tipo_solicitud === 'proyecto';
    const totalUnidades = solicitud.solicitud_items.reduce((s, i) => s + i.cantidad, 0);
    const waitingLong = isPending && isWaitingLong(solicitud.creado_en, 30);

    const clearNew = () => {
        if (isNew && onDismissNew) onDismissNew(solicitud.id);
    };

    return (
        <>
            <article
                onMouseEnter={clearNew}
                className={`group bg-white rounded-2xl border transition-all duration-200 overflow-hidden flex flex-col ${
                    isNew
                        ? 'border-emerald-400 ring-2 ring-emerald-400/25 shadow-md'
                        : isPending
                            ? 'border-slate-200 shadow-sm hover:shadow-md hover:border-slate-300'
                            : 'border-slate-200/80 shadow-xs hover:shadow-sm'
                }`}
            >
                {/* Franja superior sutil según estado/origen */}
                <div className={`h-1 w-full ${
                    isNew
                        ? 'bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-500'
                        : isPending
                            ? isProyecto ? 'bg-violet-500' : 'bg-amber-400'
                            : solicitud.estado === 'aprobada'
                                ? 'bg-emerald-500/80'
                                : 'bg-red-400/80'
                }`} />

                {/* Cabecera compacta */}
                <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/50">
                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                        {isNew ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black uppercase tracking-wider shadow-xs">
                                <Sparkles className="w-2.5 h-2.5" />
                                Nueva
                            </span>
                        ) : (
                            <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[11px] font-bold ${cfg.badge}`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                                {cfg.label}
                            </span>
                        )}

                        <span className={`inline-flex items-center gap-1 text-xs font-medium ${waitingLong ? 'text-amber-700 font-bold' : 'text-slate-500'}`}>
                            <Clock className="w-3 h-3" />
                            {timeAgo(solicitud.creado_en)}
                            <span className="text-slate-300">·</span>
                            <span className="text-slate-400 tabular-nums">{formatHora(solicitud.creado_en)}</span>
                        </span>
                    </div>

                    {isProyecto && solicitud.proyecto ? (
                        <a
                            href={`/dashboard/proyectos/${solicitud.proyecto.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-50 border border-violet-200/80 text-xs font-bold text-violet-700 hover:bg-violet-100 transition-colors max-w-[190px] shrink-0"
                        >
                            <FolderKanban className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{solicitud.proyecto.nombre}</span>
                            <ChevronRight className="w-3 h-3 shrink-0" />
                        </a>
                    ) : solicitud.ticket ? (
                        <a
                            href={`/dashboard/ticket/${solicitud.ticket.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200/80 text-xs font-bold text-indigo-700 hover:bg-indigo-100 transition-colors shrink-0"
                        >
                            <TicketIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>NC-{solicitud.ticket.numero_ticket}</span>
                            <ChevronRight className="w-3 h-3 shrink-0" />
                        </a>
                    ) : null}
                </div>

                {/* Cuerpo */}
                <div className="p-5 flex-1 flex flex-col gap-4">
                    {/* Solicitante + resumen */}
                    <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm shrink-0 border ${
                                isProyecto
                                    ? 'bg-violet-50 text-violet-700 border-violet-200'
                                    : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                            }`}>
                                {solicitud.tecnico?.full_name?.charAt(0).toUpperCase() ?? <User className="w-4 h-4" />}
                            </div>
                            <div className="min-w-0">
                                <p className="text-sm font-black text-slate-900 truncate">
                                    {solicitud.tecnico?.full_name ?? 'Técnico desconocido'}
                                </p>
                                <p className="text-xs text-slate-500 font-medium truncate">
                                    {isProyecto ? 'Retiro para Proyecto' : (solicitud.ticket?.titulo ?? 'Solicitud de materiales')}
                                </p>
                            </div>
                        </div>

                        <div className="text-right shrink-0">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-black tabular-nums">
                                {totalUnidades} {totalUnidades === 1 ? 'ud.' : 'uds.'}
                            </span>
                            <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                                {solicitud.solicitud_items.length} {solicitud.solicitud_items.length === 1 ? 'ítem' : 'ítems'}
                            </p>
                        </div>
                    </div>

                    {/* Lista de materiales */}
                    <div className="bg-slate-50/90 rounded-xl border border-slate-200/70 divide-y divide-slate-200/60 overflow-hidden">
                        {solicitud.solicitud_items.map(item => {
                            const modeloInfo = item.inventario?.modelo || item.proyecto_equipamiento?.inventario?.modelo || '—';
                            const familiaInfo = item.inventario?.familia || item.proyecto_equipamiento?.inventario?.familia_obj?.nombre || '—';
                            const esSerializado = item.inventario?.es_serializado ?? item.proyecto_equipamiento?.inventario?.es_serializado ?? false;

                            return (
                                <div key={item.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                        <div className={`p-1.5 rounded-lg shrink-0 ${
                                            esSerializado
                                                ? 'bg-indigo-100/80 text-indigo-600'
                                                : 'bg-amber-100/80 text-amber-700'
                                        }`}>
                                            {esSerializado ? <Hash className="w-3.5 h-3.5" /> : <Layers className="w-3.5 h-3.5" />}
                                        </div>
                                        <div className="min-w-0">
                                            <span className="text-sm font-bold text-slate-800 block truncate">{modeloInfo}</span>
                                            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">{familiaInfo}</span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        {item.inventario?.es_serializado && item.inventario.numero_serie && (
                                            <span className="font-mono text-[11px] bg-white border border-slate-200 px-2 py-0.5 rounded-md text-slate-600 hidden sm:inline-block">
                                                #{item.inventario.numero_serie}
                                            </span>
                                        )}
                                        <span className="text-sm font-black text-slate-900 min-w-[28px] text-right tabular-nums">
                                            ×{item.cantidad}
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Motivo rechazo */}
                    {solicitud.estado === 'rechazada' && solicitud.motivo_rechazo && (
                        <div className="flex items-start gap-2 bg-red-50 border border-red-100 rounded-xl px-3.5 py-2.5 text-xs text-red-700 font-medium">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span><span className="font-black">Motivo:</span> {solicitud.motivo_rechazo}</span>
                        </div>
                    )}

                    {/* Metadatos historial */}
                    {!isPending && solicitud.bodeguero?.full_name && (
                        <div className="flex items-center justify-between gap-2 pt-1 text-xs text-slate-400 mt-auto">
                            <p className="truncate">
                                Gestionado por <span className="font-bold text-slate-600">{solicitud.bodeguero.full_name}</span>
                                {solicitud.gestionado_en && <> · {timeAgo(solicitud.gestionado_en)}</>}
                            </p>
                            {solicitud.estado === 'aprobada' && solicitud.url_firma && (
                                <button
                                    type="button"
                                    onClick={() => setModalFirma(true)}
                                    className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-800 shrink-0 cursor-pointer"
                                >
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                    Ver firma
                                </button>
                            )}
                        </div>
                    )}

                    {/* Botones de acción (pendientes) */}
                    {isPending && (
                        <div className="flex gap-2.5 pt-1 mt-auto">
                            <button
                                type="button"
                                onClick={() => { clearNew(); setModalRechazar(true); }}
                                className="px-4 py-2.5 text-sm font-bold text-red-600 bg-white border border-red-200 rounded-xl hover:bg-red-50 transition-all active:scale-[0.98] flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                                <XCircle className="w-4 h-4" />
                                Rechazar
                            </button>
                            <button
                                type="button"
                                onClick={() => { clearNew(); setModalAprobar(true); }}
                                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 text-white text-sm font-black rounded-xl hover:bg-emerald-700 transition-all shadow-sm active:scale-[0.98] cursor-pointer"
                            >
                                <CheckCircle2 className="w-4 h-4" />
                                Aprobar y Entregar
                            </button>
                        </div>
                    )}
                </div>
            </article>

            {modalAprobar && (
                <ModalAprobar
                    solicitud={solicitud}
                    bodegasCentrales={bodegasCentrales}
                    onClose={() => setModalAprobar(false)}
                    onSuccess={onRefresh}
                />
            )}
            {modalRechazar && (
                <ModalRechazar
                    titulo="Rechazar Solicitud"
                    subtitulo={`De ${solicitud.tecnico?.full_name || 'Técnico'} · ${isProyecto ? (solicitud.proyecto?.nombre ?? 'Proyecto') : `Ticket NC-${solicitud.ticket?.numero_ticket}`}`}
                    onClose={() => setModalRechazar(false)}
                    onConfirm={async (motivo) => {
                        const res = await rechazarSolicitudAction(solicitud.id, motivo);
                        if (!res.error) onRefresh();
                        return res;
                    }}
                />
            )}
            {modalFirma && solicitud.url_firma && (
                <VisorFirmaModal
                    firmaUrl={solicitud.url_firma}
                    tecnicoNombre={solicitud.tecnico?.full_name ?? 'Técnico'}
                    fechaGestion={solicitud.gestionado_en}
                    tipo="entrega"
                    onClose={() => setModalFirma(false)}
                />
            )}
        </>
    );
}
