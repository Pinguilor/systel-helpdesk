'use client';

import React, { useState } from 'react';
import {
    XCircle, Clock, Hash, Layers, ChevronRight, Warehouse,
    User, TicketIcon, AlertTriangle, Undo2, ShieldCheck, Sparkles,
} from 'lucide-react';
import { rechazarDevolucionAction } from '../actions';
import { ModalAprobarDevolucion, ModalRechazar, VisorFirmaModal } from './SolicitudModals';
import { ESTADO_CONFIG, formatHora, timeAgo, type Bodega, type Devolucion } from './types';

export function DevolucionCard({
    devolucion,
    bodegasCentrales,
    isNew = false,
    onRefresh,
    onDismissNew,
}: {
    devolucion: Devolucion;
    bodegasCentrales: Bodega[];
    isNew?: boolean;
    onRefresh: () => void;
    onDismissNew?: (id: string) => void;
}) {
    const [modalAprobar, setModalAprobar] = useState(false);
    const [modalRechazar, setModalRechazar] = useState(false);
    const [modalFirma, setModalFirma] = useState(false);

    const cfg = ESTADO_CONFIG[devolucion.estado] ?? ESTADO_CONFIG.pendiente;
    const isPending = devolucion.estado === 'pendiente';
    const inv = devolucion.inventario;

    const clearNew = () => {
        if (isNew && onDismissNew) onDismissNew(devolucion.id);
    };

    return (
        <>
            <article
                onMouseEnter={clearNew}
                className={`bg-white rounded-2xl border transition-all duration-200 overflow-hidden flex flex-col ${
                    isNew
                        ? 'border-indigo-400 ring-2 ring-indigo-400/25 shadow-md'
                        : isPending
                            ? 'border-indigo-200/80 shadow-sm hover:shadow-md hover:border-indigo-300'
                            : 'border-slate-200/80 shadow-xs hover:shadow-sm'
                }`}
            >
                {/* Franja superior */}
                <div className={`h-1 w-full ${
                    isNew
                        ? 'bg-gradient-to-r from-indigo-500 via-violet-500 to-indigo-500'
                        : isPending
                            ? 'bg-indigo-500'
                            : devolucion.estado === 'aprobada'
                                ? 'bg-emerald-500/80'
                                : 'bg-red-400/80'
                }`} />

                {/* Cabecera */}
                <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-indigo-50/35">
                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                        {isNew ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-black uppercase tracking-wider shadow-xs">
                                <Sparkles className="w-2.5 h-2.5" />
                                Nueva
                            </span>
                        ) : (
                            <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[11px] font-bold ${cfg.badge}`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                                {cfg.label}
                            </span>
                        )}

                        <span className="inline-flex items-center gap-1 text-xs text-slate-500 font-medium">
                            <Clock className="w-3 h-3" />
                            {timeAgo(devolucion.creado_en)}
                            <span className="text-slate-300">·</span>
                            <span className="text-slate-400 tabular-nums">{formatHora(devolucion.creado_en)}</span>
                        </span>
                    </div>

                    {devolucion.ticket && (
                        <a
                            href={`/dashboard/ticket/${devolucion.ticket.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200/80 text-xs font-bold text-indigo-700 hover:bg-indigo-100 transition-colors shrink-0"
                        >
                            <TicketIcon className="w-3.5 h-3.5" />
                            <span>NC-{devolucion.ticket.numero_ticket}</span>
                            <ChevronRight className="w-3 h-3" />
                        </a>
                    )}
                </div>

                {/* Cuerpo */}
                <div className="p-5 flex-1 flex flex-col gap-4">
                    <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center font-black text-sm shrink-0 border border-indigo-200">
                            {devolucion.tecnico?.full_name?.charAt(0).toUpperCase() ?? <User className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="text-sm font-black text-slate-900">
                                {devolucion.tecnico?.full_name ?? 'Técnico'}
                            </p>
                            <p className="text-xs text-slate-500 font-medium truncate">
                                {devolucion.ticket?.titulo ?? 'Devolución desde mochila técnica'}
                            </p>
                        </div>
                    </div>

                    {/* Detalle del material */}
                    <div className="bg-indigo-50/50 rounded-xl border border-indigo-100 px-3.5 py-3 flex items-center gap-3">
                        <div className={`p-2 rounded-lg shrink-0 ${inv?.es_serializado ? 'bg-indigo-100 text-indigo-600' : 'bg-violet-100 text-violet-600'}`}>
                            {inv?.es_serializado ? <Hash className="w-4 h-4" /> : <Layers className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-slate-800 truncate">{inv?.modelo ?? '—'}</p>
                            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">{inv?.familia ?? '—'}</p>
                            {inv?.es_serializado && inv.numero_serie && (
                                <p className="font-mono text-xs text-indigo-600 mt-0.5">S/N: {inv.numero_serie}</p>
                            )}
                        </div>
                        <span className="text-base font-black text-indigo-700 shrink-0 tabular-nums">×{devolucion.cantidad}</span>
                    </div>

                    {devolucion.motivo && (
                        <div className="bg-slate-50 border border-slate-100 rounded-xl px-3.5 py-2.5 text-xs text-slate-600 font-medium">
                            <span className="font-black text-slate-700">Motivo: </span>{devolucion.motivo}
                        </div>
                    )}

                    {devolucion.estado === 'rechazada' && devolucion.motivo_rechazo && (
                        <div className="flex items-start gap-2 bg-red-50 border border-red-100 rounded-xl px-3.5 py-2.5 text-xs text-red-700 font-medium">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span><span className="font-black">Rechazado:</span> {devolucion.motivo_rechazo}</span>
                        </div>
                    )}

                    {!isPending && devolucion.bodeguero?.full_name && (
                        <div className="space-y-2 pt-1 mt-auto">
                            <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                                <p className="truncate">
                                    Gestionado por <span className="font-bold text-slate-600">{devolucion.bodeguero.full_name}</span>
                                    {devolucion.gestionado_en && <> · {timeAgo(devolucion.gestionado_en)}</>}
                                </p>
                                {devolucion.estado === 'aprobada' && devolucion.url_firma && (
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
                            {devolucion.estado === 'aprobada' && devolucion.bodega_destino?.nombre && (
                                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 border border-emerald-200 rounded-lg text-xs">
                                    <Warehouse className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                    <span className="text-slate-600 font-medium">
                                        Ingresado a <span className="font-bold text-emerald-700">{devolucion.bodega_destino.nombre}</span>
                                    </span>
                                </div>
                            )}
                        </div>
                    )}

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
                                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 text-white text-sm font-black rounded-xl hover:bg-indigo-700 transition-all shadow-sm active:scale-[0.98] cursor-pointer"
                            >
                                <Undo2 className="w-4 h-4" />
                                Revisar y Reingresar
                            </button>
                        </div>
                    )}
                </div>
            </article>

            {modalAprobar && (
                <ModalAprobarDevolucion
                    devolucion={devolucion}
                    bodegasCentrales={bodegasCentrales}
                    onClose={() => setModalAprobar(false)}
                    onSuccess={onRefresh}
                />
            )}
            {modalRechazar && (
                <ModalRechazar
                    titulo="Rechazar Devolución"
                    subtitulo={`De ${devolucion.tecnico?.full_name || 'Técnico'} · ${devolucion.cantidad}× ${inv?.modelo ?? '—'}`}
                    onClose={() => setModalRechazar(false)}
                    onConfirm={async (motivo) => {
                        const res = await rechazarDevolucionAction(devolucion.id, motivo);
                        if (!res.error) onRefresh();
                        return res;
                    }}
                />
            )}
            {modalFirma && devolucion.url_firma && (
                <VisorFirmaModal
                    firmaUrl={devolucion.url_firma}
                    tecnicoNombre={devolucion.tecnico?.full_name ?? 'Técnico'}
                    fechaGestion={devolucion.gestionado_en}
                    tipo="reingreso"
                    onClose={() => setModalFirma(false)}
                />
            )}
        </>
    );
}
