'use client';

import React, { useState, useTransition, useRef, useEffect, useCallback, useMemo } from 'react';
import {
    CheckCircle2, XCircle, Clock, Hash, Layers,
    Loader2, AlertCircle, ChevronRight, Warehouse, User,
    AlertTriangle, Undo2, PenLine, ExternalLink, X, ShieldCheck, Check,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import {
    aprobarSolicitudAction,
    aprobarDevolucionAction,
    getStockEnBodegaAction,
    getAutoAsignacionBodegasAction,
    getSeriadosDisponiblesAction,
    type StockCheckResult,
    type AutoAsignacionInput,
    type ItemBodegaAsignacion,
    type SerialProyectoAsignacion,
} from '../actions';
import { CustomSelect } from '@/app/dashboard/components/CustomSelect';
import type { Bodega, Solicitud, SolicitudItem, Devolucion } from './types';

const SignatureCanvas = dynamic(() => import('react-signature-canvas'), { ssr: false }) as any;

// ── Visor de Firma Digital ────────────────────────────────────────────────────
export function VisorFirmaModal({
    firmaUrl,
    tecnicoNombre,
    fechaGestion,
    tipo,
    onClose,
}: {
    firmaUrl: string;
    tecnicoNombre: string;
    fechaGestion: string | null;
    tipo: 'entrega' | 'reingreso';
    onClose: () => void;
}) {
    const fecha = fechaGestion
        ? new Date(fechaGestion).toLocaleString('es-CL', { dateStyle: 'long', timeStyle: 'short' })
        : '—';

    return (
        <div
            className="fixed inset-0 z-[400] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
            onClick={e => { if (e.target === e.currentTarget) onClose(); }}
        >
            <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl animate-in fade-in zoom-in-95 duration-200 overflow-hidden border border-slate-200/80">
                <div className="bg-slate-50 px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-slate-100 text-slate-600 rounded-xl">
                            <ShieldCheck className="w-4 h-4" />
                        </div>
                        <div>
                            <h3 className="text-sm font-black text-slate-800">Firma de Recepción</h3>
                            <p className="text-xs text-slate-500 font-medium">
                                {tipo === 'entrega' ? 'Cadena de custodia · Entrega' : 'Cadena de custodia · Reingreso'}
                            </p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-1.5 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer">
                        <X className="w-4 h-4 text-slate-500" />
                    </button>
                </div>

                <div className="p-5 space-y-4">
                    <div
                        className="bg-white border-2 border-slate-200 rounded-xl flex items-center justify-center overflow-hidden"
                        style={{ minHeight: 120 }}
                    >
                        <img
                            src={firmaUrl}
                            alt={`Firma de ${tecnicoNombre}`}
                            className="max-h-28 max-w-full object-contain mix-blend-multiply p-3"
                        />
                    </div>

                    <div className="bg-slate-50 border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
                        <div className="flex items-center gap-3 px-4 py-3">
                            <User className="w-4 h-4 text-slate-400 shrink-0" />
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Firmante</p>
                                <p className="text-sm font-bold text-slate-800">{tecnicoNombre}</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3 px-4 py-3">
                            <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Fecha y hora de captura</p>
                                <p className="text-sm font-bold text-slate-800">{fecha}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="px-5 pb-5 flex gap-2.5">
                    <button
                        onClick={onClose}
                        className="flex-1 px-4 py-2.5 text-sm font-bold text-slate-600 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                        Cerrar
                    </button>
                    <a
                        href={firmaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-indigo-600 border border-indigo-200 rounded-xl hover:bg-indigo-50 transition-colors"
                    >
                        <ExternalLink className="w-4 h-4" />
                        Ver original
                    </a>
                </div>
            </div>
        </div>
    );
}

// ── Selector de Bodega Central (reutilizable) ─────────────────────────────────
function BodegaSelector({
    bodegasCentrales,
    value,
    onChange,
    label = 'Destino Bodega Central',
}: {
    bodegasCentrales: Bodega[];
    value: string;
    onChange: (v: string) => void;
    label?: string;
}) {
    return (
        <div>
            <label className="flex items-center gap-2 text-xs font-black text-slate-700 uppercase tracking-widest mb-2">
                <Warehouse className="w-4 h-4 text-indigo-500" />
                {label}
            </label>
            {bodegasCentrales.length === 0 ? (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-medium text-red-600 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    No hay bodegas centrales configuradas.
                </div>
            ) : bodegasCentrales.length === 1 ? (
                <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-sm font-bold text-indigo-800 flex items-center gap-2">
                    <Warehouse className="w-4 h-4 text-indigo-500 shrink-0" />
                    {bodegasCentrales[0].nombre}
                </div>
            ) : (
                <CustomSelect
                    id="bodega-central"
                    value={value}
                    onChange={onChange}
                    placeholder="Seleccionar bodega central…"
                    options={bodegasCentrales.map(b => ({ value: b.id, label: b.nombre }))}
                />
            )}
        </div>
    );
}

// ── Dropdown de bodega de origen por ítem (con stock por bodega) ──────────────
function BodegaDropdown({
    value,
    onChange,
    bodegas,
    stockPorBodega,
    cantidad,
    disabled,
}: {
    value: string;
    onChange: (id: string) => void;
    bodegas: Bodega[];
    stockPorBodega?: Record<string, number>;
    cantidad: number;
    disabled?: boolean;
}) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const handler = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, [open]);

    const selected = bodegas.find(b => b.id === value);
    const stockDe = (id: string) => stockPorBodega?.[id] ?? 0;

    const ordenadas = stockPorBodega
        ? [...bodegas].sort((a, b) => stockDe(b.id) - stockDe(a.id) || a.nombre.localeCompare(b.nombre))
        : bodegas;
    const otrasConStock = stockPorBodega
        ? bodegas.filter(b => b.id !== value && stockDe(b.id) > 0).length
        : null;

    return (
        <div ref={ref} className="flex-1 min-w-0">
            <button
                type="button"
                onClick={() => { if (!disabled) setOpen(o => !o); }}
                disabled={disabled}
                className="w-full text-left text-xs font-bold border border-slate-200 rounded-lg px-2.5 py-1 bg-white text-slate-700 flex items-center justify-between gap-1.5 hover:border-indigo-400 focus:border-indigo-400 focus:outline-none disabled:opacity-50 transition-colors cursor-pointer"
            >
                <span className="truncate">{selected?.nombre ?? 'Seleccionar bodega…'}</span>
                <ChevronRight className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${open ? 'rotate-90' : ''}`} />
            </button>

            {open && (
                <div className="mt-1 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden max-h-56 overflow-y-auto">
                    {bodegas.length === 0 ? (
                        <p className="px-3 py-2 text-xs font-semibold text-slate-400">No hay bodegas internas activas.</p>
                    ) : ordenadas.map(b => {
                        const stock = stockDe(b.id);
                        const alcanza = stock >= cantidad;
                        return (
                            <button
                                key={b.id}
                                type="button"
                                onClick={() => { onChange(b.id); setOpen(false); }}
                                className={`w-full text-left text-xs font-bold px-3 py-2 flex items-center justify-between gap-2 hover:bg-indigo-50 transition-colors cursor-pointer ${
                                    b.id === value
                                        ? 'text-indigo-700 bg-indigo-50/60'
                                        : stockPorBodega && stock === 0
                                            ? 'text-slate-400'
                                            : 'text-slate-700'
                                }`}
                            >
                                <span className="truncate flex items-center gap-1.5">
                                    {b.id === value && <Check className="w-3.5 h-3.5 shrink-0" />}
                                    {b.nombre}
                                </span>
                                {stockPorBodega && (
                                    stock === 0 ? (
                                        <span className="shrink-0 text-[11px] font-semibold text-slate-400">sin stock</span>
                                    ) : (
                                        <span className={`shrink-0 text-[11px] font-black px-1.5 py-0.5 rounded border ${
                                            alcanza
                                                ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                                                : 'text-amber-700 bg-amber-50 border-amber-200'
                                        }`}>
                                            {stock} disp.
                                        </span>
                                    )
                                )}
                            </button>
                        );
                    })}
                    {otrasConStock === 0 && bodegas.length > 0 && (
                        <p className="px-3 py-2 text-[11px] font-semibold text-slate-500 bg-slate-50 border-t border-slate-100">
                            Ninguna otra bodega tiene stock de este ítem.
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}

// ── Selector de seriales JIT (proyecto serializado sin serial fijo) ───────────
function SelectorSerialesProyecto({
    bodegaId,
    modelo,
    cantidadRequerida,
    selected,
    onSelect,
}: {
    bodegaId: string;
    modelo: string;
    cantidadRequerida: number;
    selected: string[];
    onSelect: (ids: string[]) => void;
}) {
    const [disponibles, setDisponibles] = useState<{ id: string; numero_serie: string }[]>([]);
    const [loading, setLoading] = useState(true);
    const [filtro, setFiltro] = useState('');

    useEffect(() => {
        if (!bodegaId || !modelo) return;
        setLoading(true);
        setFiltro('');
        getSeriadosDisponiblesAction(bodegaId, modelo).then(res => {
            const list = res.data ?? [];
            setDisponibles(list);
            if (list.length > 0) {
                const validIds = new Set(list.map(d => d.id));
                const stillValid = selected.filter(id => validIds.has(id));
                if (stillValid.length !== selected.length) onSelect(stillValid);
            } else {
                onSelect([]);
            }
            setLoading(false);
        });
    }, [bodegaId, modelo]); // eslint-disable-line react-hooks/exhaustive-deps

    const filtrados = filtro
        ? disponibles.filter(d => d.numero_serie.toLowerCase().includes(filtro.toLowerCase()))
        : disponibles;

    const toggle = (id: string) => {
        if (selected.includes(id)) {
            onSelect(selected.filter(s => s !== id));
        } else if (selected.length < cantidadRequerida) {
            onSelect([...selected, id]);
        }
    };

    const isComplete = selected.length === cantidadRequerida;

    return (
        <div className="mt-2.5 border border-amber-200 rounded-xl bg-amber-50/30 overflow-hidden">
            <div className="px-3 py-2 border-b border-amber-100 flex items-center justify-between">
                <span className="text-[11px] font-black text-amber-800 uppercase tracking-wider">
                    Seleccionar seriales a despachar
                </span>
                <span className={`text-[11px] font-black px-2 py-0.5 rounded-full border ${
                    isComplete
                        ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                        : 'bg-amber-100 text-amber-800 border-amber-200'
                }`}>
                    {selected.length}/{cantidadRequerida}
                </span>
            </div>

            {loading ? (
                <div className="flex items-center gap-2 px-3 py-3">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-500" />
                    <span className="text-xs text-slate-500">Cargando seriales disponibles…</span>
                </div>
            ) : disponibles.length === 0 ? (
                <div className="px-3 py-3 text-xs text-red-600 font-semibold flex items-center gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    Sin seriales disponibles en esta bodega para &ldquo;{modelo}&rdquo;
                </div>
            ) : (
                <>
                    {disponibles.length > 5 && (
                        <div className="px-3 py-2 border-b border-amber-100">
                            <input
                                type="text"
                                value={filtro}
                                onChange={e => setFiltro(e.target.value)}
                                placeholder="Buscar N/S…"
                                className="w-full text-xs font-medium px-2.5 py-1.5 border border-amber-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-400/50 placeholder:text-slate-400"
                            />
                        </div>
                    )}
                    <div className="max-h-36 overflow-y-auto divide-y divide-amber-50">
                        {filtrados.map(inv => {
                            const isSel = selected.includes(inv.id);
                            const isDisabled = !isSel && selected.length >= cantidadRequerida;
                            return (
                                <label
                                    key={inv.id}
                                    className={`flex items-center gap-2.5 px-3 py-2 cursor-pointer transition-colors select-none ${
                                        isSel ? 'bg-emerald-50/80' : isDisabled ? 'opacity-40 cursor-default' : 'hover:bg-white'
                                    }`}
                                >
                                    <input
                                        type="checkbox"
                                        checked={isSel}
                                        disabled={isDisabled}
                                        onChange={() => toggle(inv.id)}
                                        className="w-4 h-4 rounded border-slate-300 accent-emerald-600"
                                    />
                                    <Hash className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                    <span className="font-mono text-xs font-bold text-slate-700 flex-1">{inv.numero_serie}</span>
                                    {isSel && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                                </label>
                            );
                        })}
                        {filtrados.length === 0 && filtro && (
                            <p className="text-xs text-slate-400 text-center py-3">Sin resultados para &ldquo;{filtro}&rdquo;</p>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}

// ── MODAL: Aprobar solicitud de Entrega — Despacho Multibodega ────────────────
export function ModalAprobar({
    solicitud,
    bodegasCentrales,
    onClose,
    onSuccess,
}: {
    solicitud: Solicitud;
    bodegasCentrales: Bodega[];
    onClose: () => void;
    onSuccess: () => void;
}) {
    const [itemBodegas, setItemBodegas] = useState<Record<string, string>>({});
    const [serialesSeleccionados, setSeriales] = useState<Record<string, string[]>>({});
    const [itemsAprobados, setItemsAprobados] = useState<Set<string>>(
        () => new Set(solicitud.solicitud_items.map(i => i.id))
    );
    const [stockPorItem, setStockPorItem] = useState<Record<string, StockCheckResult>>({});
    const [stockBodegasPorItem, setStockBodegasPorItem] = useState<Record<string, Record<string, number>>>({});
    const [isAutoAsignando, setIsAutoAsignando] = useState(true);
    const [checkingItems, setCheckingItems] = useState<Set<string>>(new Set());
    const [comentario, setComentario] = useState('');
    const [error, setError] = useState('');
    const [isPending, startTransition] = useTransition();
    const sigRef = useRef<any>(null);
    const [, setRenderTrigger] = useState(0);

    useEffect(() => {
        async function autoAsignar() {
            setIsAutoAsignando(true);
            const inputs: AutoAsignacionInput[] = solicitud.solicitud_items.map(i => {
                const modeloInfo = i.inventario?.modelo || i.proyecto_equipamiento?.inventario?.modelo || null;
                const familiaInfo = i.inventario?.familia || i.proyecto_equipamiento?.inventario?.familia_obj?.nombre || null;
                const esSerializadoInfo = i.inventario?.es_serializado ?? i.proyecto_equipamiento?.inventario?.es_serializado ?? false;

                return {
                    solicitudItemId: i.id,
                    inventarioId:    i.inventario?.id ?? '',
                    modelo:          modeloInfo,
                    familia:         familiaInfo,
                    esSerializado:   esSerializadoInfo,
                    cantidad:        i.cantidad,
                };
            });
            const res = await getAutoAsignacionBodegasAction(inputs);
            if (res.data) {
                const bodegas: Record<string, string> = {};
                const stock: Record<string, StockCheckResult> = {};
                const porBodega: Record<string, Record<string, number>> = {};
                for (const r of res.data) {
                    porBodega[r.solicitudItemId] = r.stockPorBodega ?? {};
                    bodegas[r.solicitudItemId] = r.bodegaId;
                    stock[r.solicitudItemId] = {
                        solicitudItemId: r.solicitudItemId,
                        disponible: r.disponible,
                        suficiente: r.suficiente,
                    };
                }
                setItemBodegas(bodegas);
                setStockPorItem(stock);
                setStockBodegasPorItem(porBodega);
            }
            setIsAutoAsignando(false);
        }
        autoAsignar();
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const handleItemBodegaChange = useCallback(async (solicitudItemId: string, newBodegaId: string) => {
        setItemBodegas(prev => ({ ...prev, [solicitudItemId]: newBodegaId }));
        setSeriales(prev => { const n = { ...prev }; delete n[solicitudItemId]; return n; });
        setCheckingItems(prev => new Set([...prev, solicitudItemId]));

        const item = solicitud.solicitud_items.find(i => i.id === solicitudItemId);
        if (item) {
            const modeloInfo = item.inventario?.modelo || item.proyecto_equipamiento?.inventario?.modelo || null;
            const familiaInfo = item.inventario?.familia || item.proyecto_equipamiento?.inventario?.familia_obj?.nombre || null;
            const esSerializadoInfo = item.inventario?.es_serializado ?? item.proyecto_equipamiento?.inventario?.es_serializado ?? false;

            const res = await getStockEnBodegaAction(newBodegaId, [{
                solicitudItemId,
                modelo:        modeloInfo,
                familia:       familiaInfo,
                esSerializado: esSerializadoInfo,
                cantidad:      item.cantidad,
            }]);
            if (res.data?.[0]) {
                setStockPorItem(prev => ({ ...prev, [solicitudItemId]: res.data![0] }));
            }
        }

        setCheckingItems(prev => { const n = new Set(prev); n.delete(solicitudItemId); return n; });
    }, [solicitud.solicitud_items]);

    const isFirmaVacia = !sigRef.current || sigRef.current.isEmpty();

    const toggleItem = (id: string) =>
        setItemsAprobados(prev => {
            const n = new Set(prev);
            if (n.has(id)) n.delete(id); else n.add(id);
            return n;
        });

    const aprobadosCount = itemsAprobados.size;
    const totalCount = solicitud.solicitud_items.length;
    const esAprobacionParcial = aprobadosCount > 0 && aprobadosCount < totalCount;
    const totalUnidadesAprobadas = solicitud.solicitud_items
        .filter(i => itemsAprobados.has(i.id))
        .reduce((s, i) => s + i.cantidad, 0);

    const esProyectoAutoSerial = (i: SolicitudItem) => {
        const esSer = i.inventario?.es_serializado ?? i.proyecto_equipamiento?.inventario?.es_serializado ?? false;
        return solicitud.tipo_solicitud === 'proyecto' && esSer && !i.inventario?.id;
    };

    const itemsConStockInsuficiente = solicitud.solicitud_items.filter(i =>
        itemsAprobados.has(i.id) && !esProyectoAutoSerial(i) &&
        stockPorItem[i.id] !== undefined && !stockPorItem[i.id].suficiente
    );
    const hayStockInsuficiente = itemsConStockInsuficiente.length > 0;

    const haySeriadosJITPendientes = solicitud.solicitud_items.some(i =>
        itemsAprobados.has(i.id) && esProyectoAutoSerial(i) &&
        (serialesSeleccionados[i.id]?.length ?? 0) !== i.cantidad
    );

    const bodegasUsadas = useMemo(() => {
        const map = new Map<string, { nombre: string; count: number }>();
        for (const [itemId, bodegaId] of Object.entries(itemBodegas)) {
            if (!itemsAprobados.has(itemId)) continue;
            const bodega = bodegasCentrales.find(b => b.id === bodegaId);
            const prev = map.get(bodegaId);
            map.set(bodegaId, { nombre: bodega?.nombre ?? bodegaId, count: (prev?.count ?? 0) + 1 });
        }
        return map;
    }, [itemBodegas, itemsAprobados, bodegasCentrales]);

    const isMultiBodega = bodegasUsadas.size > 1;
    const isGloballyChecking = isAutoAsignando || checkingItems.size > 0;

    const handleConfirm = () => {
        const itemsSinBodega = Array.from(itemsAprobados).filter(id => !itemBodegas[id]);
        if (itemsSinBodega.length > 0) { setError('Todos los ítems aprobados deben tener una bodega de origen.'); return; }
        if (aprobadosCount === 0) { setError('Debes aprobar al menos un ítem.'); return; }
        if (hayStockInsuficiente) { setError('Hay ítems con stock insuficiente. Cambia la bodega o desactiva esos ítems.'); return; }

        const itemsJITSinSeriales = solicitud.solicitud_items.filter(i =>
            itemsAprobados.has(i.id) && esProyectoAutoSerial(i) &&
            (serialesSeleccionados[i.id]?.length ?? 0) !== i.cantidad
        );
        if (itemsJITSinSeriales.length > 0) {
            const faltante = itemsJITSinSeriales[0];
            const modelo = faltante.proyecto_equipamiento?.inventario?.modelo ?? 'el ítem';
            setError(`Debes seleccionar exactamente ${faltante.cantidad} serial(es) para "${modelo}".`);
            return;
        }

        if (!sigRef.current || sigRef.current.isEmpty()) { setError('La firma del técnico es obligatoria.'); return; }
        setError('');

        const firmaBase64 = sigRef.current.getTrimmedCanvas().toDataURL('image/png');
        const itemBodegasArray: ItemBodegaAsignacion[] = Array.from(itemsAprobados).map(id => ({
            solicitudItemId: id,
            bodegaId: itemBodegas[id] || '',
        }));
        const itemsContexto = solicitud.solicitud_items
            .filter(i => itemsAprobados.has(i.id))
            .map(i => {
                const modeloInfo = i.inventario?.modelo || i.proyecto_equipamiento?.inventario?.modelo || null;
                const esSerializadoInfo = i.inventario?.es_serializado ?? i.proyecto_equipamiento?.inventario?.es_serializado ?? false;
                return {
                    cantidad:       i.cantidad,
                    modelo:         modeloInfo,
                    es_serializado: esSerializadoInfo,
                    numero_serie:   i.inventario?.numero_serie ?? null,
                };
            });

        const serialesPayload: SerialProyectoAsignacion[] = solicitud.solicitud_items
            .filter(i => itemsAprobados.has(i.id) && esProyectoAutoSerial(i))
            .map(i => ({
                solicitudItemId: i.id,
                inventarioIds:   serialesSeleccionados[i.id] ?? [],
            }));

        startTransition(async () => {
            const res = await aprobarSolicitudAction(
                solicitud.id,
                itemBodegasArray,
                Array.from(itemsAprobados),
                comentario.trim() || null,
                firmaBase64,
                solicitud.ticket?.id ?? null,
                solicitud.tecnico?.full_name ?? null,
                itemsContexto,
                serialesPayload,
            );
            if (res.error) setError(res.error);
            else { onSuccess(); onClose(); }
        });
    };

    return (
        <div
            className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
            onClick={e => { if (e.target === e.currentTarget && !isPending) onClose(); }}
        >
            <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl animate-in fade-in zoom-in-95 duration-200 overflow-hidden flex flex-col max-h-[calc(100dvh-2rem)] border border-slate-200/80">
                <div className="bg-emerald-50/90 px-6 py-4 border-b border-emerald-100 flex items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2 bg-emerald-100 text-emerald-700 rounded-xl shrink-0">
                            <CheckCircle2 className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-base font-black text-slate-900">Despachar Solicitud</h3>
                            <p className="text-xs text-slate-600 font-medium truncate">
                                {solicitud.tecnico?.full_name ?? 'Técnico'} ·{' '}
                                {solicitud.tipo_solicitud === 'proyecto'
                                    ? `Proyecto ${solicitud.proyecto?.nombre || '—'}`
                                    : `Ticket NC-${solicitud.ticket?.numero_ticket}`}
                                {esAprobacionParcial && <span className="ml-1.5 text-amber-700 font-black">· Parcial</span>}
                                {isMultiBodega && !isAutoAsignando && <span className="ml-1.5 text-indigo-700 font-black">· Multibodega</span>}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isPending}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-emerald-100/60 transition-colors cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div className="overflow-y-auto flex-1 p-6 space-y-5">
                    {isAutoAsignando && (
                        <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
                            <Loader2 className="w-4 h-4 animate-spin text-indigo-500 shrink-0" />
                            <span className="text-xs font-semibold text-slate-600">
                                Buscando mejor bodega con stock para cada ítem…
                            </span>
                        </div>
                    )}

                    {isMultiBodega && !isAutoAsignando && (
                        <div className="flex items-start gap-2.5 bg-indigo-50 border border-indigo-200 rounded-xl px-4 py-3 text-indigo-800 text-xs font-medium">
                            <Warehouse className="w-4 h-4 shrink-0 mt-0.5 text-indigo-600" />
                            <span>
                                Despacho desde <b>{bodegasUsadas.size} bodegas</b>:{' '}
                                {Array.from(bodegasUsadas.values()).map(b => `${b.nombre} (${b.count})`).join(' · ')}.
                            </span>
                        </div>
                    )}

                    {esAprobacionParcial && (
                        <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-amber-800 text-xs font-medium">
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                            <span>Aprobación parcial: se despacharán {aprobadosCount} de {totalCount} ítems.</span>
                        </div>
                    )}

                    {/* Paso 1: Materiales y bodega */}
                    <div>
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-black text-slate-700">1. Revisar materiales y bodega de origen</span>
                            <span className="text-xs font-bold text-slate-500">{aprobadosCount}/{totalCount} · {totalUnidadesAprobadas} unid.</span>
                        </div>
                        <div className="bg-slate-50 rounded-xl border border-slate-200 divide-y divide-slate-200/70 overflow-hidden">
                            {solicitud.solicitud_items.map(item => {
                                const checked = itemsAprobados.has(item.id);
                                const stock = stockPorItem[item.id];
                                const isCheckingThis = checkingItems.has(item.id);
                                const autoSerialProyecto = esProyectoAutoSerial(item);
                                const sinStock = checked && stock && !stock.suficiente && !autoSerialProyecto;
                                const esSer = item.inventario?.es_serializado ?? item.proyecto_equipamiento?.inventario?.es_serializado ?? false;
                                const tieneInventarioFijo = !!item.inventario?.id;
                                const isBodegaFija = esSer && tieneInventarioFijo;
                                const modeloInfo = item.inventario?.modelo || item.proyecto_equipamiento?.inventario?.modelo || '—';
                                const familiaInfo = item.inventario?.familia || item.proyecto_equipamiento?.inventario?.familia_obj?.nombre || '—';
                                const bodegaAsignada = itemBodegas[item.id] || '';

                                return (
                                    <div key={item.id} className={`px-4 py-3 transition-colors ${
                                        sinStock ? 'bg-red-50/70' : checked ? 'bg-white' : 'bg-slate-50/80 opacity-55'
                                    }`}>
                                        <label className="flex items-center gap-3 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={() => toggleItem(item.id)}
                                                className="w-4 h-4 rounded border-slate-300 accent-emerald-600 shrink-0"
                                            />
                                            <div className="flex flex-col min-w-0 flex-1">
                                                <span className="text-sm font-bold text-slate-800 truncate">{modeloInfo}</span>
                                                <span className="text-[11px] text-slate-400 font-semibold uppercase">{familiaInfo}</span>
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0">
                                                {esSer && item.inventario?.numero_serie && (
                                                    <span className="font-mono text-[11px] bg-indigo-50 border border-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded">
                                                        #{item.inventario.numero_serie}
                                                    </span>
                                                )}
                                                <span className="text-sm font-black text-slate-900 tabular-nums">×{item.cantidad}</span>
                                                {isCheckingThis || isAutoAsignando ? (
                                                    <Loader2 className="w-3.5 h-3.5 text-slate-300 animate-spin" />
                                                ) : stock ? (
                                                    stock.suficiente ? (
                                                        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                                                            {stock.disponible} disp.
                                                        </span>
                                                    ) : (
                                                        <span className="text-[11px] font-bold text-red-700 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded flex items-center gap-1">
                                                            <AlertTriangle className="w-3 h-3" />{stock.disponible} disp.
                                                        </span>
                                                    )
                                                ) : null}
                                            </div>
                                        </label>

                                        {checked && (
                                            <div className="mt-2.5 ml-7">
                                                <div className="flex items-start gap-2">
                                                    <Warehouse className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-1.5" />
                                                    {isBodegaFija ? (
                                                        <span className="text-xs font-bold text-slate-600 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg">
                                                            {bodegasCentrales.find(b => b.id === bodegaAsignada)?.nombre ?? 'Auto-asignada'} · fija por serial
                                                        </span>
                                                    ) : (
                                                        <BodegaDropdown
                                                            value={bodegaAsignada}
                                                            onChange={id => handleItemBodegaChange(item.id, id)}
                                                            bodegas={bodegasCentrales}
                                                            stockPorBodega={stockBodegasPorItem[item.id]}
                                                            cantidad={item.cantidad}
                                                            disabled={isAutoAsignando}
                                                        />
                                                    )}
                                                </div>
                                                {autoSerialProyecto && bodegaAsignada && (
                                                    <SelectorSerialesProyecto
                                                        bodegaId={bodegaAsignada}
                                                        modelo={modeloInfo}
                                                        cantidadRequerida={item.cantidad}
                                                        selected={serialesSeleccionados[item.id] ?? []}
                                                        onSelect={ids => setSeriales(prev => ({ ...prev, [item.id]: ids }))}
                                                    />
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Paso 2: Comentario opcional */}
                    <div>
                        <label className="block text-xs font-black text-slate-700 mb-1.5">
                            2. Comentario de entrega <span className="text-slate-400 font-medium">(opcional)</span>
                        </label>
                        <textarea
                            value={comentario}
                            onChange={e => setComentario(e.target.value)}
                            placeholder="Ej: Entregado completo en mesón…"
                            rows={2}
                            className="w-full border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-400 transition-all resize-none"
                        />
                    </div>

                    {/* Paso 3: Firma */}
                    <div>
                        <div className="flex items-center justify-between mb-1.5">
                            <label className="flex items-center gap-1.5 text-xs font-black text-slate-700">
                                <PenLine className="w-3.5 h-3.5 text-emerald-600" />
                                3. Firma del técnico <span className="text-red-500">*</span>
                            </label>
                            <button
                                type="button"
                                onClick={() => { sigRef.current?.clear(); setRenderTrigger(v => v + 1); }}
                                className="text-xs font-bold text-rose-500 hover:text-rose-700 transition-colors cursor-pointer"
                            >
                                Limpiar firma
                            </button>
                        </div>
                        <div className="bg-white border-2 border-dashed border-slate-300 rounded-xl overflow-hidden touch-none relative" style={{ height: 130 }}>
                            <SignatureCanvas
                                ref={sigRef}
                                penColor="black"
                                canvasProps={{ className: 'w-full h-full cursor-crosshair' }}
                                onEnd={() => setRenderTrigger(v => v + 1)}
                            />
                            {isFirmaVacia && (
                                <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                                    <p className="text-xs text-slate-300 font-bold uppercase tracking-widest">El técnico firma aquí</p>
                                </div>
                            )}
                        </div>
                    </div>

                    {error && (
                        <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-red-700 text-xs font-semibold">
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{error}</span>
                        </div>
                    )}
                </div>

                <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex gap-3 shrink-0">
                    <button
                        onClick={onClose}
                        disabled={isPending}
                        className="flex-1 px-4 py-2.5 text-sm font-bold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                        Cancelar
                    </button>
                    <button
                        onClick={handleConfirm}
                        disabled={isPending || isGloballyChecking || aprobadosCount === 0 || isFirmaVacia || hayStockInsuficiente || haySeriadosJITPendientes}
                        className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-black rounded-xl transition-all shadow-sm active:scale-[0.98] disabled:opacity-40 disabled:shadow-none cursor-pointer ${
                            hayStockInsuficiente || haySeriadosJITPendientes
                                ? 'bg-amber-500 text-white hover:bg-amber-600'
                                : 'bg-emerald-600 text-white hover:bg-emerald-700'
                        }`}
                    >
                        {isPending || isGloballyChecking
                            ? <Loader2 className="w-4 h-4 animate-spin" />
                            : (hayStockInsuficiente || haySeriadosJITPendientes)
                                ? <AlertTriangle className="w-4 h-4" />
                                : <CheckCircle2 className="w-4 h-4" />}
                        {isPending ? 'Procesando…' :
                         isAutoAsignando ? 'Asignando bodegas…' :
                         isGloballyChecking ? 'Verificando stock…' :
                         hayStockInsuficiente ? 'Stock insuficiente' :
                         haySeriadosJITPendientes ? 'Selecciona los seriales' :
                         esAprobacionParcial ? `Aprobar ${aprobadosCount} ítem${aprobadosCount !== 1 ? 's' : ''}` :
                         'Confirmar Entrega'}
                    </button>
                </div>
            </div>
        </div>
    );
}

// ── MODAL: Rechazar (reutilizable) ────────────────────────────────────────────
export function ModalRechazar({
    titulo,
    subtitulo,
    onClose,
    onConfirm,
}: {
    titulo: string;
    subtitulo: string;
    onClose: () => void;
    onConfirm: (motivo: string) => Promise<{ error?: string }>;
}) {
    const [motivo, setMotivo] = useState('');
    const [error, setError] = useState('');
    const [isPending, startTransition] = useTransition();

    const handleConfirm = () => {
        if (!motivo.trim()) { setError('El motivo es obligatorio.'); return; }
        setError('');
        startTransition(async () => {
            const res = await onConfirm(motivo.trim());
            if (res.error) setError(res.error);
            else onClose();
        });
    };

    return (
        <div
            className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
            onClick={e => { if (e.target === e.currentTarget && !isPending) onClose(); }}
        >
            <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl animate-in fade-in zoom-in-95 duration-200 overflow-hidden border border-slate-200/80">
                <div className="bg-red-50 px-6 py-4 border-b border-red-100 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2 bg-red-100 text-red-600 rounded-xl shrink-0"><XCircle className="w-5 h-5" /></div>
                        <div className="min-w-0">
                            <h3 className="text-base font-black text-slate-900">{titulo}</h3>
                            <p className="text-xs text-slate-500 font-medium truncate">{subtitulo}</p>
                        </div>
                    </div>
                    <button onClick={onClose} disabled={isPending} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-red-100/60 cursor-pointer">
                        <X className="w-4 h-4" />
                    </button>
                </div>
                <div className="p-6 space-y-4">
                    <div>
                        <label className="block text-xs font-black text-slate-700 mb-2">Motivo del rechazo *</label>
                        <textarea
                            value={motivo}
                            onChange={e => setMotivo(e.target.value)}
                            placeholder="Explica al técnico por qué no se puede aprobar…"
                            rows={4}
                            className="w-full border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-400 transition-all resize-none"
                        />
                    </div>
                    {error && (
                        <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-red-600 text-xs font-semibold">
                            <AlertCircle className="w-4 h-4 shrink-0" /><span>{error}</span>
                        </div>
                    )}
                </div>
                <div className="px-6 py-4 bg-slate-50/50 border-t border-slate-100 flex gap-3">
                    <button
                        onClick={onClose}
                        disabled={isPending}
                        className="flex-1 px-4 py-2.5 text-sm font-bold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                        Cancelar
                    </button>
                    <button
                        onClick={handleConfirm}
                        disabled={isPending || !motivo.trim()}
                        className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-red-600 text-white text-sm font-black rounded-xl hover:bg-red-700 transition-all shadow-sm active:scale-[0.98] disabled:opacity-40 disabled:shadow-none cursor-pointer"
                    >
                        {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
                        {isPending ? 'Rechazando…' : 'Rechazar'}
                    </button>
                </div>
            </div>
        </div>
    );
}

// ── MODAL: Aprobar Devolución ─────────────────────────────────────────────────
export function ModalAprobarDevolucion({
    devolucion,
    bodegasCentrales,
    onClose,
    onSuccess,
}: {
    devolucion: Devolucion;
    bodegasCentrales: Bodega[];
    onClose: () => void;
    onSuccess: () => void;
}) {
    const [bodegaId, setBodegaId] = useState(bodegasCentrales[0]?.id || '');
    const [comentario, setComentario] = useState('');
    const [error, setError] = useState('');
    const [isPending, startTransition] = useTransition();
    const sigRef = useRef<any>(null);
    const [, setRenderTrigger] = useState(0);
    const inv = devolucion.inventario;

    const isFirmaVacia = !sigRef.current || sigRef.current.isEmpty();

    const handleConfirm = () => {
        if (!bodegaId) { setError('Debes seleccionar una bodega central.'); return; }
        if (!sigRef.current || sigRef.current.isEmpty()) { setError('La firma del técnico es obligatoria.'); return; }
        setError('');
        const firmaBase64 = sigRef.current.getTrimmedCanvas().toDataURL('image/png');
        startTransition(async () => {
            const res = await aprobarDevolucionAction(devolucion.id, bodegaId, comentario.trim() || null, firmaBase64);
            if (res.error) setError(res.error);
            else { onSuccess(); onClose(); }
        });
    };

    return (
        <div
            className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
            onClick={e => { if (e.target === e.currentTarget && !isPending) onClose(); }}
        >
            <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl animate-in fade-in zoom-in-95 duration-200 overflow-hidden flex flex-col max-h-[calc(100dvh-2rem)] border border-slate-200/80">
                <div className="bg-indigo-50 px-6 py-4 border-b border-indigo-100 flex items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2 bg-indigo-100 text-indigo-700 rounded-xl shrink-0">
                            <Undo2 className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-base font-black text-slate-900">Confirmar Reingreso</h3>
                            <p className="text-xs text-slate-600 font-medium truncate">
                                {devolucion.tecnico?.full_name || 'Técnico'} devuelve {devolucion.cantidad}× {inv?.modelo ?? '—'}
                            </p>
                        </div>
                    </div>
                    <button onClick={onClose} disabled={isPending} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-indigo-100/60 cursor-pointer">
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div className="overflow-y-auto flex-1 p-6 space-y-5">
                    <div className="bg-indigo-50/70 border border-indigo-100 rounded-xl p-4 flex items-center gap-3">
                        <div className={`p-2.5 rounded-xl shrink-0 ${inv?.es_serializado ? 'bg-indigo-100 text-indigo-600' : 'bg-violet-100 text-violet-600'}`}>
                            {inv?.es_serializado ? <Hash className="w-4 h-4" /> : <Layers className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="text-sm font-black text-slate-800 truncate">{inv?.modelo ?? '—'}</p>
                            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{inv?.familia ?? '—'}</p>
                            {inv?.es_serializado && inv.numero_serie && (
                                <p className="font-mono text-xs text-indigo-600 mt-0.5">S/N: {inv.numero_serie}</p>
                            )}
                        </div>
                        <span className="text-lg font-black text-indigo-700 shrink-0 tabular-nums">×{devolucion.cantidad}</span>
                    </div>

                    {devolucion.motivo && (
                        <div className="bg-slate-50 border border-slate-100 rounded-xl px-4 py-3">
                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Motivo del técnico</p>
                            <p className="text-sm text-slate-600 font-medium">{devolucion.motivo}</p>
                        </div>
                    )}

                    <BodegaSelector bodegasCentrales={bodegasCentrales} value={bodegaId} onChange={setBodegaId} label="Reingresar a Bodega Central" />

                    <div>
                        <label className="block text-xs font-black text-slate-700 mb-1.5">
                            Observación <span className="text-slate-400 font-medium">(opcional)</span>
                        </label>
                        <textarea
                            value={comentario}
                            onChange={e => setComentario(e.target.value)}
                            placeholder="Ej: Material recibido en buen estado…"
                            rows={2}
                            className="w-full border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 transition-all resize-none"
                        />
                    </div>

                    <div>
                        <div className="flex items-center justify-between mb-1.5">
                            <label className="flex items-center gap-1.5 text-xs font-black text-slate-700">
                                <PenLine className="w-3.5 h-3.5 text-indigo-600" />
                                Firma del técnico <span className="text-red-500">*</span>
                            </label>
                            <button
                                type="button"
                                onClick={() => { sigRef.current?.clear(); setRenderTrigger(v => v + 1); }}
                                className="text-xs font-bold text-rose-500 hover:text-rose-700 transition-colors cursor-pointer"
                            >
                                Limpiar firma
                            </button>
                        </div>
                        <div className="bg-white border-2 border-dashed border-slate-300 rounded-xl overflow-hidden touch-none relative" style={{ height: 135 }}>
                            <SignatureCanvas
                                ref={sigRef}
                                penColor="black"
                                canvasProps={{ className: 'w-full h-full cursor-crosshair' }}
                                onEnd={() => setRenderTrigger(v => v + 1)}
                            />
                            {isFirmaVacia && (
                                <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                                    <p className="text-xs text-slate-300 font-bold uppercase tracking-widest">El técnico firma aquí</p>
                                </div>
                            )}
                        </div>
                    </div>

                    {error && (
                        <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-red-700 text-xs font-semibold">
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /><span>{error}</span>
                        </div>
                    )}
                </div>

                <div className="px-6 py-4 bg-slate-50/50 border-t border-slate-100 flex gap-3 shrink-0">
                    <button
                        onClick={onClose}
                        disabled={isPending}
                        className="flex-1 px-4 py-2.5 text-sm font-bold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                        Cancelar
                    </button>
                    <button
                        onClick={handleConfirm}
                        disabled={isPending || !bodegaId || isFirmaVacia}
                        className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 text-white text-sm font-black rounded-xl hover:bg-indigo-700 transition-all shadow-sm active:scale-[0.98] disabled:opacity-40 disabled:shadow-none cursor-pointer"
                    >
                        {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Undo2 className="w-4 h-4" />}
                        {isPending ? 'Procesando…' : 'Confirmar Reingreso'}
                    </button>
                </div>
            </div>
        </div>
    );
}
