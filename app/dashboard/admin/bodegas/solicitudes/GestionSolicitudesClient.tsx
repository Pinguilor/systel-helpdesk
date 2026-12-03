'use client';

import React, { useState, useTransition, useRef, useEffect, useCallback, useMemo } from 'react';
import {
    CheckCircle2, XCircle, Clock, PackageCheck, Hash, Layers,
    Loader2, AlertCircle, ChevronRight, ChevronLeft, Warehouse, User,
    TicketIcon, AlertTriangle, Package, Undo2, PenLine,
    ExternalLink, X, ShieldCheck, ArrowLeftRight, Check,
} from 'lucide-react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
    aprobarSolicitudAction, rechazarSolicitudAction,
    aprobarDevolucionAction, rechazarDevolucionAction,
    getStockEnBodegaAction, getAutoAsignacionBodegasAction,
    getSeriadosDisponiblesAction, loadMoreHistorialAction,
    type ItemContexto, type StockCheckResult,
    type AutoAsignacionInput, type ItemBodegaAsignacion,
    type SerialProyectoAsignacion, type DevolucionLogistica, type LoteDevolucion,
} from './actions';
import { BandejaLogisticaInversa } from './BandejaLogisticaInversa';
import { CustomSelect } from '@/app/dashboard/components/CustomSelect';
import { useRouter } from 'next/navigation';

const SignatureCanvas = dynamic(() => import('react-signature-canvas'), { ssr: false }) as any;

// ── Tipos ────────────────────────────────────────────────────────────────────
interface Bodega { id: string; nombre: string; tipo: string; }

interface InvItem {
    id: string;
    modelo: string | null;
    familia: string | null;
    es_serializado: boolean;
    numero_serie: string | null;
    cantidad: number;
    bodega_actual?: { nombre: string } | null;
}

interface SolicitudItem { 
    id: string; 
    cantidad: number; 
    inventario: InvItem | null;
    proyecto_equipamiento?: {
        inventario?: {
            modelo: string;
            familia_obj?: { nombre: string };
            es_serializado: boolean;
        }
    };
}

interface Solicitud {
    id: string;
    estado: 'pendiente' | 'aprobada' | 'rechazada';
    creado_en: string;
    gestionado_en: string | null;
    motivo_rechazo: string | null;
    url_firma: string | null;
    tecnico: { id: string; full_name: string | null } | null;
    bodeguero: { full_name: string | null } | null;
    ticket: { id: string; numero_ticket: number; titulo: string } | null;
    proyecto: { id: string; nombre: string } | null;
    tipo_solicitud: string;
    solicitud_items: SolicitudItem[];
}

interface Devolucion {
    id: string;
    estado: 'pendiente' | 'aprobada' | 'rechazada';
    creado_en: string;
    gestionado_en: string | null;
    motivo: string | null;
    motivo_rechazo: string | null;
    cantidad: number;
    url_firma: string | null;
    tecnico: { id: string; full_name: string | null } | null;
    bodeguero: { full_name: string | null } | null;
    ticket: { id: string; numero_ticket: number; titulo: string } | null;
    bodega_destino: { nombre: string } | null;
    inventario: InvItem | null;
}

interface Props {
    solicitudes: Solicitud[];
    devoluciones: Devolucion[];
    devolucionesLogistica: DevolucionLogistica[];
    lotesLogistica: LoteDevolucion[];
    bodegasCentrales: Bodega[];
    totalSolicitudesAprobadas: number;
    totalSolicitudesRechazadas: number;
    totalDevolucionesAprobadas: number;
    totalDevolucionesRechazadas: number;
}

// ── Helpers ──────────────────────────────────────────────────────────────────
function timeAgo(dateStr: string) {
    const diff = (Date.now() - new Date(dateStr).getTime()) / 1000;
    if (diff < 60) return 'hace un momento';
    if (diff < 3600) return `hace ${Math.floor(diff / 60)} min`;
    if (diff < 86400) return `hace ${Math.floor(diff / 3600)} h`;
    return `hace ${Math.floor(diff / 86400)} días`;
}

const ESTADO_CONFIG = {
    pendiente: { label: 'Pendiente', bg: 'bg-amber-50',   border: 'border-amber-200',  dot: 'bg-amber-400',  text: 'text-amber-700'  },
    aprobada:  { label: 'Aprobada',  bg: 'bg-emerald-50', border: 'border-emerald-200', dot: 'bg-emerald-500', text: 'text-emerald-700' },
    rechazada: { label: 'Rechazada', bg: 'bg-red-50',     border: 'border-red-200',    dot: 'bg-red-400',    text: 'text-red-700'    },
};

// ── Visor de Firma Digital ────────────────────────────────────────────────────
function VisorFirmaModal({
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
        <div className="fixed inset-0 z-[400] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl animate-in fade-in zoom-in-95 duration-200 overflow-hidden">

                {/* Header */}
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
                    <button onClick={onClose}
                        className="p-1.5 hover:bg-slate-200 rounded-lg transition-colors">
                        <X className="w-4 h-4 text-slate-500" />
                    </button>
                </div>

                <div className="p-6 space-y-5">
                    {/* Imagen de la firma */}
                    <div className="bg-white border-2 border-slate-200 rounded-xl flex items-center justify-center overflow-hidden"
                        style={{ minHeight: 120 }}>
                        <img
                            src={firmaUrl}
                            alt={`Firma de ${tecnicoNombre}`}
                            className="max-h-28 max-w-full object-contain mix-blend-multiply p-3"
                        />
                    </div>

                    {/* Contexto de seguridad */}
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

                {/* Footer */}
                <div className="px-6 pb-6 flex gap-3">
                    <button onClick={onClose}
                        className="flex-1 px-4 py-2.5 text-sm font-bold text-slate-600 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors">
                        Cerrar
                    </button>
                    <a href={firmaUrl} target="_blank" rel="noopener noreferrer"
                        className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-indigo-600 border border-indigo-200 rounded-xl hover:bg-indigo-50 transition-colors">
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

// ── MODAL: Aprobar solicitud de Entrega — Despacho Multibodega ────────────────
// ── Dropdown personalizado de bodegas (reemplaza <select> nativo) ────────────
function BodegaDropdown({ value, onChange, bodegas, stockPorBodega, cantidad, disabled }: {
    value: string;
    onChange: (id: string) => void;
    bodegas: Bodega[];
    /** Stock del ítem por bodega (bodegaId → unidades). Si no viene, no se muestra stock. */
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

    // Bodegas con stock primero (más stock arriba), luego el resto por nombre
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
                className="w-full text-left text-[10px] font-bold border border-slate-200 rounded-md px-2 py-0.5 bg-white text-slate-700 flex items-center justify-between gap-1 hover:border-indigo-400 focus:border-indigo-400 focus:outline-none disabled:opacity-50 transition-colors"
            >
                <span className="truncate">{selected?.nombre ?? 'Seleccionar bodega…'}</span>
                <ChevronRight className={`w-3 h-3 text-slate-400 shrink-0 transition-transform ${open ? 'rotate-90' : ''}`} />
            </button>
            {/* Lista en el flujo normal (no absoluta): así no la recorta el contenedor con overflow-hidden */}
            {open && (
                <div className="mt-1 bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden max-h-56 overflow-y-auto">
                    {bodegas.length === 0 ? (
                        <p className="px-3 py-2 text-[10px] font-semibold text-slate-400">No hay bodegas internas activas.</p>
                    ) : ordenadas.map(b => {
                        const stock = stockDe(b.id);
                        const alcanza = stock >= cantidad;
                        return (
                            <button
                                key={b.id}
                                type="button"
                                onClick={() => { onChange(b.id); setOpen(false); }}
                                className={`w-full text-left text-[10px] font-bold px-3 py-2 flex items-center justify-between gap-2 hover:bg-indigo-50 transition-colors ${b.id === value ? 'text-indigo-700 bg-indigo-50/60' : stockPorBodega && stock === 0 ? 'text-slate-400' : 'text-slate-700'}`}
                            >
                                <span className="truncate flex items-center gap-1">
                                    {b.id === value && <Check className="w-3 h-3 shrink-0" />}
                                    {b.nombre}
                                </span>
                                {stockPorBodega && (
                                    stock === 0 ? (
                                        <span className="shrink-0 text-[9px] font-bold text-slate-400">sin stock</span>
                                    ) : (
                                        <span className={`shrink-0 text-[9px] font-black px-1.5 py-0.5 rounded border ${alcanza ? 'text-emerald-600 bg-emerald-50 border-emerald-200' : 'text-amber-600 bg-amber-50 border-amber-200'}`}>
                                            {stock} disp.
                                        </span>
                                    )
                                )}
                            </button>
                        );
                    })}
                    {otrasConStock === 0 && bodegas.length > 0 && (
                        <p className="px-3 py-2 text-[10px] font-semibold text-slate-500 bg-slate-50 border-t border-slate-100">
                            Ninguna otra bodega tiene stock de este ítem.
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}

// ── Selector de seriales JIT (proyecto serializado sin serial fijo) ───────────
function SelectorSerialesProyecto({ bodegaId, modelo, cantidadRequerida, selected, onSelect }: {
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
            // Limpiar selecciones que ya no existen en la nueva bodega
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
        <div className="mt-2 border border-amber-200 rounded-xl bg-amber-50/30 overflow-hidden">
            <div className="px-3 py-2 border-b border-amber-100 flex items-center justify-between">
                <span className="text-[10px] font-black text-amber-700 uppercase tracking-wider">
                    Seleccionar seriales a despachar
                </span>
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                    isComplete
                        ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                        : 'bg-amber-100 text-amber-700 border-amber-200'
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
                    Sin seriales disponibles en esta bodega para "{modelo}"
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
                                className="w-full text-xs font-medium px-2 py-1 border border-amber-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-amber-400 placeholder:text-slate-400"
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
                                        className="w-3.5 h-3.5 rounded border-slate-300 accent-emerald-600"
                                    />
                                    <Hash className="w-3 h-3 text-slate-400 shrink-0" />
                                    <span className="font-mono text-xs font-bold text-slate-700 flex-1">{inv.numero_serie}</span>
                                    {isSel && <Check className="w-3 h-3 text-emerald-500 shrink-0" />}
                                </label>
                            );
                        })}
                        {filtrados.length === 0 && filtro && (
                            <p className="text-[11px] text-slate-400 text-center py-3">Sin resultados para "{filtro}"</p>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}

function ModalAprobar({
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
    // Bodega de origen por ítem: solicitudItemId → bodegaId
    const [itemBodegas, setItemBodegas] = useState<Record<string, string>>({});
    // Seriales elegidos por el bodeguero para ítems JIT de proyecto: itemId → inventario UUID[]
    const [serialesSeleccionados, setSeriales] = useState<Record<string, string[]>>({});
    const [itemsAprobados, setItemsAprobados] = useState<Set<string>>(
        () => new Set(solicitud.solicitud_items.map(i => i.id))
    );
    const [stockPorItem, setStockPorItem] = useState<Record<string, StockCheckResult>>({});
    // Stock de cada ítem en cada bodega (itemId → bodegaId → unidades), para el selector
    const [stockBodegasPorItem, setStockBodegasPorItem] = useState<Record<string, Record<string, number>>>({});
    const [isAutoAsignando, setIsAutoAsignando] = useState(true);
    const [checkingItems, setCheckingItems] = useState<Set<string>>(new Set());
    const [comentario, setComentario] = useState('');
    const [error, setError] = useState('');
    const [isPending, startTransition] = useTransition();
    const sigRef = useRef<any>(null);
    const [renderTrigger, setRenderTrigger] = useState(0);

    // ── Auto-asignación inteligente al montar ─────────────────────────────────
    useEffect(() => {
        async function autoAsignar() {
            setIsAutoAsignando(true);
            const inputs: AutoAsignacionInput[] = solicitud.solicitud_items.map(i => {
                const modeloInfo = i.inventario?.modelo || i.proyecto_equipamiento?.inventario?.modelo || null;
                const familiaInfo = i.inventario?.familia || i.proyecto_equipamiento?.inventario?.familia_obj?.nombre || null;
                const esSerializadoInfo = i.inventario?.es_serializado ?? i.proyecto_equipamiento?.inventario?.es_serializado ?? false;
                
                return {
                solicitudItemId: i.id,
                inventarioId:    i.inventario?.id ?? '', // Si es un item de proyecto, inventarioId estara vacio y la BD buscara por modelo/familia
                modelo:          modeloInfo,
                familia:         familiaInfo,
                esSerializado:   esSerializadoInfo,
                cantidad:        i.cantidad,
            }});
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

    // ── Override manual de bodega por ítem ───────────────────────────────────
    const handleItemBodegaChange = useCallback(async (solicitudItemId: string, newBodegaId: string) => {
        setItemBodegas(prev => ({ ...prev, [solicitudItemId]: newBodegaId }));
        // Al cambiar de bodega, los seriales elegidos para ese ítem ya no son válidos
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

    // ── Derivados ─────────────────────────────────────────────────────────────
    const isFirmaVacia = !sigRef.current || sigRef.current.isEmpty();

    const toggleItem = (id: string) =>
        setItemsAprobados(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

    const aprobadosCount = itemsAprobados.size;
    const totalCount = solicitud.solicitud_items.length;
    const esAprobacionParcial = aprobadosCount > 0 && aprobadosCount < totalCount;
    const totalUnidadesAprobadas = solicitud.solicitud_items
        .filter(i => itemsAprobados.has(i.id))
        .reduce((s, i) => s + i.cantidad, 0);

    // Serializado de proyecto sin inventario físico fijo → el backend (RPC) auto-asigna
    // el serial; el front no debe bloquear por "stock insuficiente".
    const esProyectoAutoSerial = (i: SolicitudItem) => {
        const esSer = i.inventario?.es_serializado ?? i.proyecto_equipamiento?.inventario?.es_serializado ?? false;
        return solicitud.tipo_solicitud === 'proyecto' && esSer && !i.inventario?.id;
    };

    const itemsConStockInsuficiente = solicitud.solicitud_items.filter(i =>
        itemsAprobados.has(i.id) && !esProyectoAutoSerial(i) &&
        stockPorItem[i.id] !== undefined && !stockPorItem[i.id].suficiente
    );
    const hayStockInsuficiente = itemsConStockInsuficiente.length > 0;

    // ítems JIT de proyecto aprobados que aún no tienen todos sus seriales elegidos
    const haySeriadosJITPendientes = solicitud.solicitud_items.some(i =>
        itemsAprobados.has(i.id) && esProyectoAutoSerial(i) &&
        (serialesSeleccionados[i.id]?.length ?? 0) !== i.cantidad
    );

    // Detectar si el despacho cruza múltiples bodegas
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

        // Validar que todos los ítems JIT de proyecto tengan sus seriales seleccionados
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
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl animate-in fade-in zoom-in-95 duration-200 overflow-hidden flex flex-col max-h-[calc(100dvh-2rem)]">
                <div className="bg-emerald-50 px-6 py-4 border-b border-emerald-100 flex items-center gap-3 shrink-0">
                    <div className="p-2 bg-emerald-100 text-emerald-700 rounded-xl">
                        <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div>
                        <h3 className="text-base font-black text-slate-800">Confirmar Aprobación</h3>
                        <p className="text-xs text-slate-500 font-medium">
                            {solicitud.tipo_solicitud === 'proyecto' 
                                ? `Proyecto ${solicitud.proyecto?.nombre || '—'}` 
                                : `Ticket NC-${solicitud.ticket?.numero_ticket}`}
                            {esAprobacionParcial && <span className="ml-2 text-amber-600 font-black">· Parcial</span>}
                            {isMultiBodega && !isAutoAsignando && <span className="ml-2 text-blue-600 font-black">· Multibodega</span>}
                        </p>
                    </div>
                </div>

                <div className="overflow-y-auto flex-1 p-6 space-y-5">

                    {/* ── Banner de auto-asignación en curso ── */}
                    {isAutoAsignando && (
                        <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
                            <Loader2 className="w-4 h-4 animate-spin text-indigo-500 shrink-0" />
                            <span className="text-xs font-semibold text-slate-600">
                                Buscando mejor bodega para cada ítem…
                            </span>
                        </div>
                    )}

                    {/* ── Banner multibodega ── */}
                    {isMultiBodega && !isAutoAsignando && (
                        <div className="flex items-start gap-2 bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 text-blue-700 text-xs font-medium">
                            <Warehouse className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>
                                Despacho desde <b>{bodegasUsadas.size} bodegas distintas</b>:{' '}
                                {Array.from(bodegasUsadas.values()).map(b => `${b.nombre} (${b.count})`).join(' · ')}.
                                Revisa la asignación por ítem antes de aprobar.
                            </span>
                        </div>
                    )}

                    {/* ── Aprobación parcial ── */}
                    {esAprobacionParcial && (
                        <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-amber-700 text-xs font-medium">
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>Aprobación parcial: {aprobadosCount} de {totalCount} ítems serán despachados.</span>
                        </div>
                    )}

                    {/* ── Lista de ítems con bodega por ítem ── */}
                    <div>
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Ítems · Bodega de origen</span>
                            <span className="text-[10px] font-black text-slate-500">{aprobadosCount}/{totalCount} · {totalUnidadesAprobadas} unid.</span>
                        </div>
                        <div className="bg-slate-50 rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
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
                                        sinStock  ? 'bg-red-50/60' :
                                        checked   ? 'bg-emerald-50/40' : 'bg-white opacity-55'
                                    }`}>
                                        {/* Fila superior: checkbox + nombre + cantidad + stock */}
                                        <label className="flex items-center gap-3 cursor-pointer">
                                            <input type="checkbox" checked={checked} onChange={() => toggleItem(item.id)}
                                                className="w-4 h-4 rounded border-slate-300 text-emerald-600 accent-emerald-600 shrink-0" />
                                            <div className="flex flex-col min-w-0 flex-1">
                                                <span className="text-sm font-bold text-slate-700 truncate">{modeloInfo}</span>
                                                <span className="text-[10px] text-slate-400 font-bold uppercase">{familiaInfo}</span>
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0">
                                                {esSer && item.inventario?.numero_serie && (
                                                    <span className="font-mono text-[10px] bg-indigo-50 border border-indigo-100 text-indigo-600 px-1.5 py-0.5 rounded">
                                                        #{item.inventario.numero_serie}
                                                    </span>
                                                )}
                                                <span className="text-sm font-black text-slate-800">x{item.cantidad}</span>
                                                {isCheckingThis || isAutoAsignando ? (
                                                    <Loader2 className="w-3.5 h-3.5 text-slate-300 animate-spin" />
                                                ) : stock ? (
                                                    stock.suficiente ? (
                                                        <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                                                            {stock.disponible} disp.
                                                        </span>
                                                    ) : (
                                                        <span className="text-[10px] font-black text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded flex items-center gap-1">
                                                            <AlertTriangle className="w-3 h-3" />{stock.disponible} disp.
                                                        </span>
                                                    )
                                                ) : null}
                                            </div>
                                        </label>

                                        {/* Fila inferior: selector de bodega + seriales JIT */}
                                        {checked && (
                                            <div className="mt-2 ml-7">
                                                <div className="flex items-start gap-2">
                                                    <Warehouse className="w-3 h-3 text-slate-400 shrink-0 mt-1" />
                                                    {isBodegaFija ? (
                                                        /* Serializado y fijo: bodega fija, no editable */
                                                        <span className="text-[10px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md">
                                                            {bodegasCentrales.find(b => b.id === bodegaAsignada)?.nombre ?? 'Auto-asignada'}
                                                            {' '}· fija por serial
                                                        </span>
                                                    ) : (
                                                        /* Genérico o serializado JIT: bodega seleccionable */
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
                                                {/* Selector de seriales JIT: solo para ítems serializados de proyecto sin serial fijo */}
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

                    {/* ── Comentario ── */}
                    <div>
                        <label className="block text-xs font-black text-slate-700 uppercase tracking-widest mb-2">
                            Comentario de Entrega <span className="text-slate-400 font-medium normal-case tracking-normal">(opcional)</span>
                        </label>
                        <textarea value={comentario} onChange={e => setComentario(e.target.value)}
                            placeholder="Ej: Botonera desde Bodega 123, Impresora desde Bodega 132…"
                            rows={2} className="w-full border-2 border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all resize-none" />
                    </div>

                    {/* ── Firma del Técnico ── */}
                    <div>
                        <div className="flex items-center justify-between mb-2">
                            <label className="flex items-center gap-2 text-xs font-black text-slate-700 uppercase tracking-widest">
                                <PenLine className="w-3.5 h-3.5 text-emerald-600" />
                                Firma del Técnico <span className="text-red-500">*</span>
                            </label>
                            <button type="button"
                                onClick={() => { sigRef.current?.clear(); setRenderTrigger(v => v + 1); }}
                                className="text-[10px] font-bold text-rose-500 hover:text-rose-700 uppercase tracking-wider transition-colors">
                                Borrar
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
                        <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-red-600 text-sm font-medium">
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /><span>{error}</span>
                        </div>
                    )}
                </div>

                <div className="px-6 pb-6 pt-4 border-t border-slate-100 flex gap-3 shrink-0">
                    <button onClick={onClose} disabled={isPending}
                        className="flex-1 px-4 py-2.5 text-sm font-bold text-slate-600 border border-slate-300 rounded-xl hover:bg-slate-50 transition-colors disabled:opacity-50">
                        Cancelar
                    </button>
                    <button
                        onClick={handleConfirm}
                        disabled={isPending || isGloballyChecking || aprobadosCount === 0 || isFirmaVacia || hayStockInsuficiente || haySeriadosJITPendientes}
                        className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-black rounded-xl transition-all shadow-md active:scale-95 disabled:opacity-40 disabled:shadow-none ${
                            hayStockInsuficiente || haySeriadosJITPendientes
                                ? 'bg-amber-500 text-white hover:bg-amber-600'
                                : 'bg-emerald-600 text-white hover:bg-emerald-700'
                        }`}>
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
                         'Aprobar Todo'}
                    </button>
                </div>
            </div>
        </div>
    );
}

// ── MODAL: Rechazar (genérico, reutilizable) ──────────────────────────────────
function ModalRechazar({
    titulo,
    subtitulo,
    accentColor = 'red',
    onClose,
    onConfirm,
}: {
    titulo: string;
    subtitulo: string;
    accentColor?: 'red';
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
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl animate-in fade-in zoom-in-95 duration-200 overflow-hidden">
                <div className="bg-red-50 px-6 py-4 border-b border-red-100 flex items-center gap-3">
                    <div className="p-2 bg-red-100 text-red-600 rounded-xl"><XCircle className="w-5 h-5" /></div>
                    <div>
                        <h3 className="text-base font-black text-slate-800">{titulo}</h3>
                        <p className="text-xs text-slate-500 font-medium">{subtitulo}</p>
                    </div>
                </div>
                <div className="p-6 space-y-4">
                    <div>
                        <label className="block text-xs font-black text-slate-700 uppercase tracking-widest mb-2">Motivo del Rechazo *</label>
                        <textarea value={motivo} onChange={e => setMotivo(e.target.value)}
                            placeholder="Explica al técnico por qué no se puede aprobar…"
                            rows={4} className="w-full border-2 border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all resize-none" />
                    </div>
                    {error && (
                        <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-red-600 text-sm font-medium">
                            <AlertCircle className="w-4 h-4 shrink-0" /><span>{error}</span>
                        </div>
                    )}
                </div>
                <div className="px-6 pb-6 flex gap-3">
                    <button onClick={onClose} disabled={isPending}
                        className="flex-1 px-4 py-2.5 text-sm font-bold text-slate-600 border border-slate-300 rounded-xl hover:bg-slate-50 transition-colors disabled:opacity-50">
                        Cancelar
                    </button>
                    <button onClick={handleConfirm} disabled={isPending || !motivo.trim()}
                        className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-red-600 text-white text-sm font-black rounded-xl hover:bg-red-700 transition-all shadow-md active:scale-95 disabled:opacity-40 disabled:shadow-none">
                        {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
                        {isPending ? 'Rechazando…' : 'Rechazar'}
                    </button>
                </div>
            </div>
        </div>
    );
}

// ── MODAL: Aprobar Devolución ─────────────────────────────────────────────────
function ModalAprobarDevolucion({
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
    const [renderTrigger, setRenderTrigger] = useState(0);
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
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl animate-in fade-in zoom-in-95 duration-200 overflow-hidden flex flex-col max-h-[calc(100dvh-2rem)]">
                <div className="bg-indigo-50 px-6 py-4 border-b border-indigo-100 flex items-center gap-3 shrink-0">
                    <div className="p-2 bg-indigo-100 text-indigo-700 rounded-xl">
                        <Undo2 className="w-5 h-5" />
                    </div>
                    <div>
                        <h3 className="text-base font-black text-slate-800">Confirmar Reingreso</h3>
                        <p className="text-xs text-slate-500 font-medium">
                            {devolucion.tecnico?.full_name || 'Técnico'} devuelve {devolucion.cantidad}x {inv?.modelo ?? '—'}
                        </p>
                    </div>
                </div>

                <div className="overflow-y-auto flex-1 p-6 space-y-5">
                    {/* Resumen del ítem */}
                    <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex items-center gap-3">
                        <div className={`p-2.5 rounded-xl shrink-0 ${inv?.es_serializado ? 'bg-indigo-100 text-indigo-600' : 'bg-violet-100 text-violet-600'}`}>
                            {inv?.es_serializado ? <Hash className="w-4 h-4" /> : <Layers className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="text-sm font-black text-slate-800 truncate">{inv?.modelo ?? '—'}</p>
                            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{inv?.familia ?? '—'}</p>
                            {inv?.es_serializado && inv.numero_serie && (
                                <p className="font-mono text-[10px] text-indigo-600 mt-0.5">S/N: {inv.numero_serie}</p>
                            )}
                        </div>
                        <span className="text-xl font-black text-indigo-700 shrink-0">x{devolucion.cantidad}</span>
                    </div>

                    {devolucion.motivo && (
                        <div className="bg-slate-50 border border-slate-100 rounded-xl px-4 py-3">
                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Motivo del técnico</p>
                            <p className="text-sm text-slate-600 font-medium">{devolucion.motivo}</p>
                        </div>
                    )}

                    <BodegaSelector bodegasCentrales={bodegasCentrales} value={bodegaId} onChange={setBodegaId} label="Reingresar a Bodega Central" />

                    <div>
                        <label className="block text-xs font-black text-slate-700 uppercase tracking-widest mb-2">
                            Observación <span className="text-slate-400 font-medium normal-case tracking-normal">(opcional)</span>
                        </label>
                        <textarea value={comentario} onChange={e => setComentario(e.target.value)}
                            placeholder="Ej: Material recibido en buen estado…"
                            rows={3} className="w-full border-2 border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all resize-none" />
                    </div>

                    {/* ── Firma del Técnico ─────────────────────────────────── */}
                    <div>
                        <div className="flex items-center justify-between mb-2">
                            <label className="flex items-center gap-2 text-xs font-black text-slate-700 uppercase tracking-widest">
                                <PenLine className="w-3.5 h-3.5 text-indigo-600" />
                                Firma del Técnico <span className="text-red-500">*</span>
                            </label>
                            <button type="button"
                                onClick={() => { sigRef.current?.clear(); setRenderTrigger(v => v + 1); }}
                                className="text-[10px] font-bold text-rose-500 hover:text-rose-700 uppercase tracking-wider transition-colors">
                                Borrar
                            </button>
                        </div>
                        <div className="bg-white border-2 border-dashed border-slate-300 rounded-xl overflow-hidden touch-none relative" style={{ height: 140 }}>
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
                        <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-red-600 text-sm font-medium">
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /><span>{error}</span>
                        </div>
                    )}
                </div>

                <div className="px-6 pb-6 pt-4 border-t border-slate-100 flex gap-3 shrink-0">
                    <button onClick={onClose} disabled={isPending}
                        className="flex-1 px-4 py-2.5 text-sm font-bold text-slate-600 border border-slate-300 rounded-xl hover:bg-slate-50 transition-colors disabled:opacity-50">
                        Cancelar
                    </button>
                    <button onClick={handleConfirm} disabled={isPending || !bodegaId || isFirmaVacia}
                        className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 text-white text-sm font-black rounded-xl hover:bg-indigo-700 transition-all shadow-md active:scale-95 disabled:opacity-40 disabled:shadow-none">
                        {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Undo2 className="w-4 h-4" />}
                        {isPending ? 'Procesando…' : 'Confirmar Reingreso'}
                    </button>
                </div>
            </div>
        </div>
    );
}

// ── Tarjeta de Solicitud de ENTREGA ──────────────────────────────────────────
function SolicitudCard({
    solicitud,
    bodegasCentrales,
    onRefresh,
}: {
    solicitud: Solicitud;
    bodegasCentrales: Bodega[];
    onRefresh: () => void;
}) {
    const [modalAprobar, setModalAprobar] = useState(false);
    const [modalRechazar, setModalRechazar] = useState(false);
    const [modalFirma, setModalFirma] = useState(false);
    const cfg = ESTADO_CONFIG[solicitud.estado] ?? ESTADO_CONFIG.pendiente;
    const isPending = solicitud.estado === 'pendiente';
    const totalUnidades = solicitud.solicitud_items.reduce((s, i) => s + i.cantidad, 0);

    return (
        <>
            <div className={`bg-white rounded-2xl border ${cfg.border} shadow-sm overflow-hidden transition-all hover:shadow-md`}>
                <div className={`px-5 py-3.5 ${cfg.bg} border-b ${cfg.border} flex items-center justify-between`}>
                    <div className="flex items-center gap-3">
                        <div className={`w-2 h-2 rounded-full ${cfg.dot} shrink-0`} />
                        <span className={`text-xs font-black uppercase tracking-widest ${cfg.text}`}>{cfg.label}</span>
                        <span className="text-slate-300">·</span>
                        <span className="text-xs font-medium text-slate-500 flex items-center gap-1">
                            <Clock className="w-3 h-3" />{timeAgo(solicitud.creado_en)}
                        </span>
                    </div>
                    {solicitud.tipo_solicitud === 'proyecto' && solicitud.proyecto ? (
                        <a href={`/dashboard/proyectos/${solicitud.proyecto.id}`} target="_blank" rel="noopener noreferrer"
                            className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800 hover:underline transition-colors">
                            <Layers className="w-3.5 h-3.5" />Proyecto: {solicitud.proyecto.nombre}<ChevronRight className="w-3 h-3" />
                        </a>
                    ) : solicitud.ticket ? (
                        <a href={`/dashboard/ticket/${solicitud.ticket.id}`} target="_blank" rel="noopener noreferrer"
                            className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800 hover:underline transition-colors">
                            <TicketIcon className="w-3.5 h-3.5" />NC-{solicitud.ticket.numero_ticket}<ChevronRight className="w-3 h-3" />
                        </a>
                    ) : null}
                </div>

                <div className="p-5">
                    <div className="flex flex-col sm:flex-row sm:items-start gap-3 mb-4">
                        <div className="flex items-center gap-2.5 flex-1 min-w-0">
                            <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-black text-sm shrink-0 border border-indigo-200">
                                {solicitud.tecnico?.full_name?.charAt(0).toUpperCase() ?? <User className="w-4 h-4" />}
                            </div>
                            <div className="min-w-0">
                                <p className="text-sm font-black text-slate-800 truncate">{solicitud.tecnico?.full_name ?? 'Técnico desconocido'}</p>
                                <p className="text-xs text-slate-500 font-medium truncate">
                                    {solicitud.tipo_solicitud === 'proyecto' ? 'Equipamiento de Proyecto' : (solicitud.ticket?.titulo ?? '—')}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">{solicitud.solicitud_items.length} línea{solicitud.solicitud_items.length !== 1 ? 's' : ''}</span>
                            <span className="text-slate-300">·</span>
                            <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">{totalUnidades} unid.</span>
                        </div>
                    </div>

                    <div className="bg-slate-50 rounded-xl border border-slate-100 divide-y divide-slate-100 overflow-hidden mb-4">
                        {solicitud.solicitud_items.map(item => {
                            const modeloInfo = item.inventario?.modelo || item.proyecto_equipamiento?.inventario?.modelo || '—';
                            const familiaInfo = item.inventario?.familia || item.proyecto_equipamiento?.inventario?.familia_obj?.nombre || '—';
                            const esSerializado = item.inventario?.es_serializado ?? item.proyecto_equipamiento?.inventario?.es_serializado ?? false;
                            
                            return (
                            <div key={item.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                    <div className={`p-1 rounded-md shrink-0 ${esSerializado ? 'bg-indigo-100 text-indigo-600' : 'bg-amber-100 text-amber-600'}`}>
                                        {esSerializado ? <Hash className="w-3 h-3" /> : <Layers className="w-3 h-3" />}
                                    </div>
                                    <div className="min-w-0">
                                        <span className="text-sm font-bold text-slate-700 block truncate">{modeloInfo}</span>
                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{familiaInfo}</span>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    {item.inventario?.es_serializado && item.inventario.numero_serie && (
                                        <span className="font-mono text-[10px] bg-white border border-slate-200 px-1.5 py-0.5 rounded text-slate-600 hidden sm:block">#{item.inventario.numero_serie}</span>
                                    )}
                                    <span className="text-sm font-black text-slate-800 min-w-[30px] text-right">x{item.cantidad}</span>
                                </div>
                            </div>
                        )})}
                    </div>

                    {solicitud.estado === 'rechazada' && solicitud.motivo_rechazo && (
                        <div className="mb-4 flex items-start gap-2 bg-red-50 border border-red-100 rounded-xl px-4 py-3 text-xs text-red-700 font-medium">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span><span className="font-black">Motivo:</span> {solicitud.motivo_rechazo}</span>
                        </div>
                    )}

                    {solicitud.estado !== 'pendiente' && solicitud.bodeguero?.full_name && (
                        <div className="flex items-center justify-between mb-4">
                            <p className="text-[10px] text-slate-400 font-medium">
                                Gestionado por <span className="font-black text-slate-600">{solicitud.bodeguero.full_name}</span>
                                {solicitud.gestionado_en && <> · {timeAgo(solicitud.gestionado_en)}</>}
                            </p>
                            {solicitud.estado === 'aprobada' && solicitud.url_firma && (
                                <button onClick={() => setModalFirma(true)}
                                    className="inline-flex items-center gap-1.5 text-[10px] font-black text-indigo-600 hover:text-indigo-800 uppercase tracking-wider transition-colors">
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                    Ver Firma
                                </button>
                            )}
                        </div>
                    )}

                    {isPending && (
                        <div className="flex gap-2.5 pt-1">
                            <button onClick={() => setModalRechazar(true)}
                                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-red-600 border border-red-200 rounded-xl hover:bg-red-50 transition-all active:scale-95">
                                <XCircle className="w-4 h-4" />Rechazar
                            </button>
                            <button onClick={() => setModalAprobar(true)}
                                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 text-white text-sm font-black rounded-xl hover:bg-emerald-700 transition-all shadow-md active:scale-95">
                                <CheckCircle2 className="w-4 h-4" />Aprobar
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {modalAprobar && (
                <ModalAprobar solicitud={solicitud} bodegasCentrales={bodegasCentrales}
                    onClose={() => setModalAprobar(false)} onSuccess={onRefresh} />
            )}
            {modalRechazar && (
                <ModalRechazar
                    titulo="Rechazar Solicitud"
                    subtitulo={`De ${solicitud.tecnico?.full_name || 'Técnico'} · Ticket NC-${solicitud.ticket?.numero_ticket}`}
                    onClose={() => setModalRechazar(false)}
                    onConfirm={async (motivo) => {
                        const res = await rechazarSolicitudAction(solicitud.id, motivo);
                        if (!res.error) onRefresh();   // refresca la bandeja tras rechazar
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

// ── Tarjeta de DEVOLUCIÓN ────────────────────────────────────────────────────
function DevolucionCard({
    devolucion,
    bodegasCentrales,
    onRefresh,
}: {
    devolucion: Devolucion;
    bodegasCentrales: Bodega[];
    onRefresh: () => void;
}) {
    const [modalAprobar, setModalAprobar] = useState(false);
    const [modalRechazar, setModalRechazar] = useState(false);
    const [modalFirma, setModalFirma] = useState(false);
    const cfg = ESTADO_CONFIG[devolucion.estado] ?? ESTADO_CONFIG.pendiente;
    const isPending = devolucion.estado === 'pendiente';
    const inv = devolucion.inventario;

    return (
        <>
            <div className={`bg-white rounded-2xl border-2 shadow-sm overflow-hidden transition-all hover:shadow-md ${isPending ? 'border-indigo-200' : cfg.border}`}>
                {/* Header con acento índigo */}
                <div className={`px-5 py-3.5 border-b flex items-center justify-between ${isPending ? 'bg-indigo-50 border-indigo-100' : `${cfg.bg} ${cfg.border}`}`}>
                    <div className="flex items-center gap-3">
                        <div className={`w-2 h-2 rounded-full ${cfg.dot} shrink-0`} />
                        <span className={`text-xs font-black uppercase tracking-widest ${isPending ? 'text-indigo-700' : cfg.text}`}>{cfg.label}</span>
                        <span className="text-slate-300">·</span>
                        <span className="text-xs font-medium text-slate-500 flex items-center gap-1">
                            <Clock className="w-3 h-3" />{timeAgo(devolucion.creado_en)}
                        </span>
                        {/* Badge tipo */}
                        <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 bg-indigo-100 text-indigo-700 text-[10px] font-black rounded-full uppercase tracking-wider">
                            <Undo2 className="w-2.5 h-2.5" />Devolución
                        </span>
                    </div>
                    {devolucion.ticket && (
                        <a href={`/dashboard/ticket/${devolucion.ticket.id}`} target="_blank" rel="noopener noreferrer"
                            className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800 hover:underline transition-colors">
                            <TicketIcon className="w-3.5 h-3.5" />NC-{devolucion.ticket.numero_ticket}<ChevronRight className="w-3 h-3" />
                        </a>
                    )}
                </div>

                <div className="p-5">
                    {/* Descripción principal: "[Técnico] devuelve [N]x [Material] del Ticket #[ID]" */}
                    <div className="flex items-start gap-3 mb-4">
                        <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-black text-sm shrink-0 border-2 border-indigo-200">
                            {devolucion.tecnico?.full_name?.charAt(0).toUpperCase() ?? <User className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="text-sm font-black text-slate-800">
                                <span className="text-indigo-700">{devolucion.tecnico?.full_name ?? 'Técnico'}</span>
                                {' devuelve '}
                                <span className="text-slate-900">{devolucion.cantidad}x {inv?.modelo ?? '—'}</span>
                                {devolucion.ticket && (
                                    <> del Ticket <span className="text-indigo-600">NC-{devolucion.ticket.numero_ticket}</span></>
                                )}
                            </p>
                            {devolucion.ticket?.titulo && (
                                <p className="text-xs text-slate-400 font-medium mt-0.5 truncate">{devolucion.ticket.titulo}</p>
                            )}
                        </div>
                    </div>

                    {/* Detalle del material */}
                    <div className="bg-indigo-50/60 rounded-xl border border-indigo-100 px-4 py-3 mb-4 flex items-center gap-3">
                        <div className={`p-2 rounded-lg shrink-0 ${inv?.es_serializado ? 'bg-indigo-100 text-indigo-600' : 'bg-violet-100 text-violet-600'}`}>
                            {inv?.es_serializado ? <Hash className="w-4 h-4" /> : <Layers className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-slate-700 truncate">{inv?.modelo ?? '—'}</p>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{inv?.familia ?? '—'}</p>
                            {inv?.es_serializado && inv.numero_serie && (
                                <p className="font-mono text-[10px] text-indigo-500 mt-0.5">S/N: {inv.numero_serie}</p>
                            )}
                        </div>
                        <span className="text-lg font-black text-indigo-700 shrink-0">x{devolucion.cantidad}</span>
                    </div>

                    {/* Motivo del técnico */}
                    {devolucion.motivo && (
                        <div className="mb-4 bg-slate-50 border border-slate-100 rounded-xl px-4 py-2.5 text-xs text-slate-600 font-medium">
                            <span className="font-black text-slate-700">Motivo: </span>{devolucion.motivo}
                        </div>
                    )}

                    {/* Motivo de rechazo */}
                    {devolucion.estado === 'rechazada' && devolucion.motivo_rechazo && (
                        <div className="mb-4 flex items-start gap-2 bg-red-50 border border-red-100 rounded-xl px-4 py-3 text-xs text-red-700 font-medium">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span><span className="font-black">Rechazado:</span> {devolucion.motivo_rechazo}</span>
                        </div>
                    )}

                    {/* Gestionado por + Bodega Destino */}
                    {devolucion.estado !== 'pendiente' && devolucion.bodeguero?.full_name && (
                        <div className="mb-4 space-y-2">
                            <div className="flex items-center justify-between">
                                <p className="text-[10px] text-slate-400 font-medium">
                                    Gestionado por <span className="font-black text-slate-600">{devolucion.bodeguero.full_name}</span>
                                    {devolucion.gestionado_en && <> · {timeAgo(devolucion.gestionado_en)}</>}
                                </p>
                                {devolucion.estado === 'aprobada' && devolucion.url_firma && (
                                    <button onClick={() => setModalFirma(true)}
                                        className="inline-flex items-center gap-1.5 text-[10px] font-black text-indigo-600 hover:text-indigo-800 uppercase tracking-wider transition-colors">
                                        <ShieldCheck className="w-3.5 h-3.5" />
                                        Ver Firma
                                    </button>
                                )}
                            </div>
                            {devolucion.estado === 'aprobada' && devolucion.bodega_destino?.nombre && (
                                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 border border-emerald-200 rounded-lg">
                                    <Warehouse className="w-3 h-3 text-emerald-600 shrink-0" />
                                    <span className="text-[10px] text-slate-500 font-medium">
                                        Ingresado a: <span className="font-black text-emerald-700">{devolucion.bodega_destino.nombre}</span>
                                    </span>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Acciones */}
                    {isPending && (
                        <div className="flex gap-2.5 pt-1">
                            <button onClick={() => setModalRechazar(true)}
                                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-red-600 border border-red-200 rounded-xl hover:bg-red-50 transition-all active:scale-95">
                                <XCircle className="w-4 h-4" />Rechazar
                            </button>
                            <button onClick={() => setModalAprobar(true)}
                                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 text-white text-sm font-black rounded-xl hover:bg-indigo-700 transition-all shadow-md active:scale-95">
                                <Undo2 className="w-4 h-4" />Revisar y Reingresar
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {modalAprobar && (
                <ModalAprobarDevolucion devolucion={devolucion} bodegasCentrales={bodegasCentrales}
                    onClose={() => setModalAprobar(false)} onSuccess={onRefresh} />
            )}
            {modalRechazar && (
                <ModalRechazar
                    titulo="Rechazar Devolución"
                    subtitulo={`De ${devolucion.tecnico?.full_name || 'Técnico'} · ${devolucion.cantidad}x ${inv?.modelo ?? '—'}`}
                    onClose={() => setModalRechazar(false)}
                    onConfirm={async (motivo) => {
                        const res = await rechazarDevolucionAction(devolucion.id, motivo);
                        if (!res.error) onRefresh();   // refresca la bandeja tras rechazar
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

// ── Componente Principal ──────────────────────────────────────────────────────
type BandejaTipo = 'entregas' | 'devoluciones' | 'logistica_inversa';
type FiltroEstado = 'todas' | 'pendiente' | 'aprobada' | 'rechazada';

export function GestionSolicitudesClient({
    solicitudes: initialSolicitudes,
    devoluciones: initialDevoluciones,
    devolucionesLogistica: initialDevolucionesLogistica,
    lotesLogistica: initialLotesLogistica,
    bodegasCentrales,
    totalSolicitudesAprobadas,
    totalSolicitudesRechazadas,
    totalDevolucionesAprobadas,
    totalDevolucionesRechazadas,
}: Props) {
    const router = useRouter();
    const [bandeja, setBandeja] = useState<BandejaTipo>('entregas');
    const [filtro, setFiltro] = useState<FiltroEstado>('pendiente');
    const [allSolicitudes, setAllSolicitudes] = useState<Solicitud[]>(initialSolicitudes);
    const [allDevoluciones, setAllDevoluciones] = useState<Devolucion[]>(initialDevoluciones);
    const [allDevolucionesLogistica, setAllDevolucionesLogistica] = useState<DevolucionLogistica[]>(initialDevolucionesLogistica);
    const [allLotesLogistica, setAllLotesLogistica] = useState<LoteDevolucion[]>(initialLotesLogistica);
    const [loadingMore, setLoadingMore] = useState(false);

    // Re-sincroniza el estado local cuando el servidor envía datos frescos
    // (router.refresh() tras aprobar/rechazar dispara revalidatePath en el action).
    // Sin esto, useState(initial...) ignora los props actualizados y la tarjeta
    // procesada no desaparece de 'Pendientes' hasta recargar con F5.
    useEffect(() => { setAllSolicitudes(initialSolicitudes); }, [initialSolicitudes]);
    useEffect(() => { setAllDevoluciones(initialDevoluciones); }, [initialDevoluciones]);
    useEffect(() => { setAllDevolucionesLogistica(initialDevolucionesLogistica); }, [initialDevolucionesLogistica]);
    useEffect(() => { setAllLotesLogistica(initialLotesLogistica); }, [initialLotesLogistica]);

    const handleRefresh = () => router.refresh();

    // ── Datos filtrados por bandeja activa ───────────────────────────────────
    const dataset = (bandeja === 'entregas' ? allSolicitudes : allDevoluciones) as (Solicitud | Devolucion)[];

    const filtrados = dataset.filter(s =>
        filtro === 'todas' ? true : s.estado === filtro
    );

    // Counts: pendientes from local state (fully loaded), aprobadas/rechazadas from server totals
    const pendientesCnt = dataset.filter(s => s.estado === 'pendiente').length;
    const totalAprobadas  = bandeja === 'entregas' ? totalSolicitudesAprobadas  : totalDevolucionesAprobadas;
    const totalRechazadas = bandeja === 'entregas' ? totalSolicitudesRechazadas : totalDevolucionesRechazadas;

    const counts = {
        todas:     pendientesCnt + totalAprobadas + totalRechazadas,
        pendiente: pendientesCnt,
        aprobada:  totalAprobadas,
        rechazada: totalRechazadas,
    };

    // ── Load More ────────────────────────────────────────────────────────────
    const loadedAprobadas  = dataset.filter(s => s.estado === 'aprobada').length;
    const loadedRechazadas = dataset.filter(s => s.estado === 'rechazada').length;

    const hasMoreAprobadas  = loadedAprobadas  < totalAprobadas;
    const hasMoreRechazadas = loadedRechazadas < totalRechazadas;

    const hasMore =
        (filtro === 'aprobada'  && hasMoreAprobadas)  ||
        (filtro === 'rechazada' && hasMoreRechazadas) ||
        (filtro === 'todas'     && (hasMoreAprobadas || hasMoreRechazadas));

    async function handleLoadMore() {
        setLoadingMore(true);
        const tabla = bandeja === 'entregas' ? 'solicitudes_materiales' : 'solicitudes_devoluciones';

        // Determine which state to load next
        const estadoToLoad: 'aprobada' | 'rechazada' =
            (filtro === 'rechazada' || !hasMoreAprobadas) ? 'rechazada' : 'aprobada';

        const loadedForEstado = estadoToLoad === 'aprobada' ? loadedAprobadas : loadedRechazadas;
        const page = Math.floor(loadedForEstado / 30);

        const result = await loadMoreHistorialAction(tabla, estadoToLoad, page);
        if (!result.error && result.data.length > 0) {
            if (bandeja === 'entregas') {
                setAllSolicitudes(prev => [...prev, ...result.data as Solicitud[]]);
            } else {
                setAllDevoluciones(prev => [...prev, ...result.data as Devolucion[]]);
            }
        }
        setLoadingMore(false);
    }

    const filtros: { key: FiltroEstado; label: string; count: number; color: string }[] = [
        { key: 'pendiente', label: 'Pendientes', count: counts.pendiente, color: 'amber' },
        { key: 'aprobada',  label: 'Aprobadas',  count: counts.aprobada,  color: 'emerald' },
        { key: 'rechazada', label: 'Rechazadas', count: counts.rechazada, color: 'red' },
        { key: 'todas',     label: 'Todas',      count: counts.todas,     color: 'slate' },
    ];

    const pendientesEntregas     = allSolicitudes.filter(s => s.estado === 'pendiente').length;
    const pendientesDevoluciones = allDevoluciones.filter(s => s.estado === 'pendiente').length;
    const pendientesLogistica    = allDevolucionesLogistica.length + allLotesLogistica.length;

    return (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">

            {/* Breadcrumb */}
            <nav className="flex items-center gap-2 text-sm">
                <Link href="/dashboard/admin" className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-600 transition-colors font-medium">
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Inicio
                </Link>
                <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
                <span className="font-black text-slate-700">Solicitudes</span>
            </nav>

            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="p-3 bg-emerald-100 rounded-2xl">
                        <PackageCheck className="w-7 h-7 text-emerald-600" />
                    </div>
                    <div>
                        <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Logística</p>
                        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                            Solicitudes y Devoluciones
                        </h1>
                        <p className="text-sm text-slate-500 mt-0.5">
                            Bandeja unificada de entregas y reingresos de materiales
                        </p>
                    </div>
                </div>
                <button onClick={handleRefresh}
                    className="self-start sm:self-auto flex items-center gap-2 px-4 py-2 text-xs font-bold text-slate-600 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors bg-white shadow-sm">
                    <Loader2 className="w-3.5 h-3.5" />Actualizar
                </button>
            </div>

            {/* ── Toggle Maestro: Entregas / Devoluciones ──────────────────── */}
            <div className="bg-slate-100 border border-slate-200 p-1.5 rounded-2xl flex gap-1.5 shadow-inner">
                <button
                    onClick={() => setBandeja('entregas')}
                    className={`flex-1 flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl text-sm font-black transition-all ${
                        bandeja === 'entregas'
                            ? 'bg-white text-emerald-700 shadow-md ring-1 ring-slate-200/60'
                            : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/60'
                    }`}
                >
                    <Package className="w-4 h-4" />
                    <span>Solicitudes (Entregas)</span>
                    {pendientesEntregas > 0 && (
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${bandeja === 'entregas' ? 'bg-amber-100 text-amber-700' : 'bg-slate-200 text-slate-600'}`}>
                            {pendientesEntregas}
                        </span>
                    )}
                </button>
                <button
                    onClick={() => setBandeja('devoluciones')}
                    className={`flex-1 flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl text-sm font-black transition-all ${
                        bandeja === 'devoluciones'
                            ? 'bg-white text-indigo-700 shadow-md ring-1 ring-slate-200/60'
                            : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/60'
                    }`}
                >
                    <Undo2 className="w-4 h-4" />
                    <span>Devoluciones</span>
                    {pendientesDevoluciones > 0 && (
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${bandeja === 'devoluciones' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-200 text-slate-600'}`}>
                            {pendientesDevoluciones}
                        </span>
                    )}
                </button>
                <button
                    onClick={() => setBandeja('logistica_inversa')}
                    className={`flex-1 flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl text-sm font-black transition-all ${
                        bandeja === 'logistica_inversa'
                            ? 'bg-white text-orange-700 shadow-md ring-1 ring-slate-200/60'
                            : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/60'
                    }`}
                >
                    <ArrowLeftRight className="w-4 h-4" />
                    <span>Reingresos de Proyectos</span>
                    {pendientesLogistica > 0 && (
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${bandeja === 'logistica_inversa' ? 'bg-orange-100 text-orange-700' : 'bg-slate-200 text-slate-600'}`}>
                            {pendientesLogistica}
                        </span>
                    )}
                </button>
            </div>

            {/* ── Logística Inversa ────────────────────────────────────────── */}
            {bandeja === 'logistica_inversa' && (
                <BandejaLogisticaInversa
                    devoluciones={allDevolucionesLogistica}
                    lotes={allLotesLogistica}
                    bodegas={bodegasCentrales}
                    onRefresh={handleRefresh}
                />
            )}

            {/* ── Filtros de Estado + Grid (ocultos en Logística Inversa) ──── */}
            {bandeja !== 'logistica_inversa' && <>
            <div className="flex flex-wrap gap-2">
                {filtros.map(f => {
                    const isActive = filtro === f.key;
                    const colorMap: Record<string, string> = {
                        amber:   isActive ? 'bg-amber-500 text-white border-amber-500 shadow-md'   : 'bg-white text-amber-700 border-amber-200 hover:bg-amber-50',
                        emerald: isActive ? 'bg-emerald-600 text-white border-emerald-600 shadow-md' : 'bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50',
                        red:     isActive ? 'bg-red-500 text-white border-red-500 shadow-md'       : 'bg-white text-red-600 border-red-200 hover:bg-red-50',
                        slate:   isActive ? 'bg-slate-800 text-white border-slate-800 shadow-md'   : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50',
                    };
                    return (
                        <button key={f.key} onClick={() => setFiltro(f.key)}
                            className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-black transition-all ${colorMap[f.color]}`}>
                            {f.label}
                            <span className={`min-w-[20px] text-center px-1.5 py-0.5 rounded-full text-[10px] font-black ${isActive ? 'bg-white/20' : 'bg-slate-100 text-slate-600'}`}>
                                {f.count}
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* ── Grid de Tarjetas ─────────────────────────────────────────── */}
            {filtrados.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center shadow-sm">
                    <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${bandeja === 'devoluciones' ? 'bg-indigo-50' : 'bg-slate-100'}`}>
                        {bandeja === 'devoluciones'
                            ? <Undo2 className="w-8 h-8 text-indigo-300" />
                            : <PackageCheck className="w-8 h-8 text-slate-300" />
                        }
                    </div>
                    <h3 className="text-lg font-black text-slate-700 mb-1">
                        {filtro === 'pendiente'
                            ? `No hay ${bandeja === 'devoluciones' ? 'devoluciones' : 'solicitudes'} pendientes`
                            : `No hay ${bandeja === 'devoluciones' ? 'devoluciones' : 'solicitudes'} ${filtro === 'todas' ? '' : filtro + 's'}`
                        }
                    </h3>
                    <p className="text-sm font-medium text-slate-400">
                        {filtro === 'pendiente'
                            ? bandeja === 'devoluciones'
                                ? 'Cuando un técnico solicite devolver materiales, aparecerán aquí.'
                                : 'Cuando un técnico solicite materiales, aparecerán aquí.'
                            : 'Prueba cambiando el filtro superior.'
                        }
                    </p>
                </div>
            ) : (
                <>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {bandeja === 'entregas'
                            ? (filtrados as Solicitud[]).map(sol => (
                                <SolicitudCard key={sol.id} solicitud={sol} bodegasCentrales={bodegasCentrales} onRefresh={handleRefresh} />
                            ))
                            : (filtrados as Devolucion[]).map(dev => (
                                <DevolucionCard key={dev.id} devolucion={dev} bodegasCentrales={bodegasCentrales} onRefresh={handleRefresh} />
                            ))
                        }
                    </div>

                    {hasMore && (
                        <div className="flex justify-center pt-2">
                            <button
                                onClick={handleLoadMore}
                                disabled={loadingMore}
                                className="inline-flex items-center gap-2 px-5 py-2.5 border border-slate-200 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50 transition-colors bg-white shadow-sm"
                            >
                                {loadingMore
                                    ? <Loader2 className="w-4 h-4 animate-spin" />
                                    : <PackageCheck className="w-4 h-4" />
                                }
                                {loadingMore
                                    ? 'Cargando…'
                                    : (() => {
                                        const restAprobadas  = totalAprobadas  - loadedAprobadas;
                                        const restRechazadas = totalRechazadas - loadedRechazadas;
                                        if (filtro === 'aprobada')  return `Cargar más (${restAprobadas} restantes)`;
                                        if (filtro === 'rechazada') return `Cargar más (${restRechazadas} restantes)`;
                                        return `Cargar más (${restAprobadas + restRechazadas} restantes)`;
                                    })()
                                }
                            </button>
                        </div>
                    )}
                </>
            )}
            </>}
        </div>
    );
}
