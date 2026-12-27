'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
    PackageCheck, Undo2, ArrowLeftRight, ChevronLeft, ChevronRight,
    Search, X, Loader2, BellRing, TicketIcon, FolderKanban,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { createClient } from '@/lib/supabase/client';
import {
    loadMoreHistorialAction,
    checkPendientesSnapshotAction,
    type DevolucionLogistica,
    type LoteDevolucion,
} from './actions';
import { BandejaLogisticaInversa } from './BandejaLogisticaInversa';
import { SolicitudesLiveBar } from './components/SolicitudesLiveBar';
import { SolicitudCard } from './components/SolicitudCard';
import { DevolucionCard } from './components/DevolucionCard';
import {
    DEFAULT_SOUND_PREFS,
    loadSoundPrefs,
    saveSoundPrefs,
    unlockAudio,
    isAudioUnlocked,
    playFriendlyChime,
    type SoundPrefs,
    type SoundToneId,
} from './lib/solicitudSound';
import type {
    Bodega,
    Solicitud,
    Devolucion,
    BandejaTipo,
    FiltroEstado,
    FiltroOrigen,
    LiveArrivalToast,
} from './components/types';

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

const BASE_DOC_TITLE = 'Gestión de Solicitudes y Devoluciones — Systel';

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

    // ── Navegación y filtros ─────────────────────────────────────────────────
    const [bandeja, setBandeja] = useState<BandejaTipo>('entregas');
    const [filtro, setFiltro] = useState<FiltroEstado>('pendiente');
    const [origenFiltro, setOrigenFiltro] = useState<FiltroOrigen>('todos');
    const [searchQuery, setSearchQuery] = useState('');

    // ── Datos locales sincronizados con el Server Component ──────────────────
    const [allSolicitudes, setAllSolicitudes] = useState<Solicitud[]>(initialSolicitudes);
    const [allDevoluciones, setAllDevoluciones] = useState<Devolucion[]>(initialDevoluciones);
    const [allDevolucionesLogistica, setAllDevolucionesLogistica] = useState<DevolucionLogistica[]>(initialDevolucionesLogistica);
    const [allLotesLogistica, setAllLotesLogistica] = useState<LoteDevolucion[]>(initialLotesLogistica);
    const [loadingMore, setLoadingMore] = useState(false);

    // ── Estado en vivo y alertas sonoras ─────────────────────────────────────
    const [soundPrefs, setSoundPrefs] = useState<SoundPrefs>(DEFAULT_SOUND_PREFS);
    const [audioUnlocked, setAudioUnlocked] = useState(false);
    const [realtimeStatus, setRealtimeStatus] = useState<'connecting' | 'connected' | 'fallback'>('connecting');
    const [isSyncing, setIsSyncing] = useState(false);
    const [lastSyncAt, setLastSyncAt] = useState<Date | null>(null);
    const [newArrivalIds, setNewArrivalIds] = useState<Set<string>>(() => new Set());
    const [toasts, setToasts] = useState<LiveArrivalToast[]>([]);

    // Referencias para comparar llegadas nuevas sin disparar sonido en la carga inicial
    const prefsRef = useRef<SoundPrefs>(DEFAULT_SOUND_PREFS);
    const seenEntregasRef = useRef<Set<string>>(
        new Set(initialSolicitudes.filter(s => s.estado === 'pendiente').map(s => s.id))
    );
    const seenDevolucionesRef = useRef<Set<string>>(
        new Set(initialDevoluciones.filter(d => d.estado === 'pendiente').map(d => d.id))
    );
    const seenCustodiaRef = useRef<Set<string>>(
        new Set(initialDevolucionesLogistica.map(d => d.custodiaId))
    );
    const seenLotesRef = useRef<Set<string>>(
        new Set(initialLotesLogistica.map(l => l.loteId))
    );
    const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const lastChimeAtRef = useRef<number>(0);

    useEffect(() => {
        const loaded = loadSoundPrefs();
        setSoundPrefs(loaded);
        prefsRef.current = loaded;
        setLastSyncAt(new Date());
        setAudioUnlocked(isAudioUnlocked());
    }, []);

    // Desbloqueo automático y silencioso del audio con el primer gesto del usuario en la página
    useEffect(() => {
        if (audioUnlocked) return;
        const tryUnlock = async () => {
            const ok = await unlockAudio();
            if (ok) setAudioUnlocked(true);
        };
        window.addEventListener('pointerdown', tryUnlock, { passive: true });
        window.addEventListener('keydown', tryUnlock, { passive: true });
        return () => {
            window.removeEventListener('pointerdown', tryUnlock);
            window.removeEventListener('keydown', tryUnlock);
        };
    }, [audioUnlocked]);

    const updateSoundPrefs = useCallback((patch: Partial<SoundPrefs>) => {
        setSoundPrefs(prev => {
            const next = { ...prev, ...patch };
            prefsRef.current = next;
            saveSoundPrefs(next);
            return next;
        });
    }, []);

    const triggerChime = useCallback(async (kind: 'entrega' | 'devolucion') => {
        const p = prefsRef.current;
        if (!p.enabled) return;
        if (kind === 'devolucion' && !p.alertOnReturns) return;
        // Evita superposición si entran varias filas en el mismo segundo
        const now = Date.now();
        if (now - lastChimeAtRef.current < 1500) return;
        lastChimeAtRef.current = now;

        const played = await playFriendlyChime(kind, p.tone, p.volume);
        if (played) setAudioUnlocked(true);
    }, []);

    const pushToast = useCallback((toast: Omit<LiveArrivalToast, 'createdAt'>) => {
        setToasts(prev => {
            const withoutDup = prev.filter(t => t.id !== toast.id);
            return [{ ...toast, createdAt: Date.now() }, ...withoutDup].slice(0, 3);
        });
    }, []);

    // Auto-ocultar toasts después de 9 segundos
    useEffect(() => {
        if (toasts.length === 0) return;
        const timer = setInterval(() => {
            const cutoff = Date.now() - 9000;
            setToasts(prev => prev.filter(t => t.createdAt > cutoff));
        }, 1500);
        return () => clearInterval(timer);
    }, [toasts.length]);

    // Actualizar título de pestaña cuando hay solicitudes recién llegadas sin revisar
    useEffect(() => {
        if (typeof document === 'undefined') return;
        if (newArrivalIds.size > 0) {
            document.title = `(${newArrivalIds.size} nueva${newArrivalIds.size > 1 ? 's' : ''}) Solicitudes — Systel`;
        } else {
            document.title = BASE_DOC_TITLE;
        }
        return () => { document.title = BASE_DOC_TITLE; };
    }, [newArrivalIds.size]);

    const dismissNew = useCallback((id: string) => {
        setNewArrivalIds(prev => {
            if (!prev.has(id)) return prev;
            const next = new Set(prev);
            next.delete(id);
            return next;
        });
    }, []);

    // ── Sincronizar props frescos del servidor + detectar novedades reales ───
    useEffect(() => {
        setAllSolicitudes(initialSolicitudes);
        setLastSyncAt(new Date());
        setIsSyncing(false);

        const currentPendientes = initialSolicitudes.filter(s => s.estado === 'pendiente');
        const brandNew = currentPendientes.filter(s => !seenEntregasRef.current.has(s.id));

        if (brandNew.length > 0) {
            setNewArrivalIds(prev => {
                const next = new Set(prev);
                brandNew.forEach(s => next.add(s.id));
                return next;
            });
            triggerChime('entrega');

            const first = brandNew[0];
            const origenLabel = first.tipo_solicitud === 'proyecto'
                ? (first.proyecto?.nombre ? `Proyecto ${first.proyecto.nombre}` : 'Proyecto')
                : first.ticket ? `NC-${first.ticket.numero_ticket}` : 'Materiales';
            const totalUds = first.solicitud_items.reduce((sum, it) => sum + it.cantidad, 0);

            pushToast({
                id: first.id,
                kind: 'entrega',
                bandeja: 'entregas',
                title: brandNew.length === 1
                    ? `Nueva solicitud de ${first.tecnico?.full_name ?? 'Técnico'}`
                    : `${brandNew.length} nuevas solicitudes de material`,
                subtitle: brandNew.length === 1
                    ? `${origenLabel} · ${totalUds} ${totalUds === 1 ? 'unidad' : 'unidades'}`
                    : 'Revisa la bandeja de Por Entregar',
            });
        }

        seenEntregasRef.current = new Set(currentPendientes.map(s => s.id));
    }, [initialSolicitudes, triggerChime, pushToast]);

    useEffect(() => {
        setAllDevoluciones(initialDevoluciones);

        const currentPendientes = initialDevoluciones.filter(d => d.estado === 'pendiente');
        const brandNew = currentPendientes.filter(d => !seenDevolucionesRef.current.has(d.id));

        if (brandNew.length > 0) {
            setNewArrivalIds(prev => {
                const next = new Set(prev);
                brandNew.forEach(d => next.add(d.id));
                return next;
            });
            triggerChime('devolucion');

            const first = brandNew[0];
            pushToast({
                id: first.id,
                kind: 'devolucion',
                bandeja: 'devoluciones',
                title: brandNew.length === 1
                    ? `Devolución de ${first.tecnico?.full_name ?? 'Técnico'}`
                    : `${brandNew.length} nuevas devoluciones`,
                subtitle: brandNew.length === 1
                    ? `${first.cantidad}× ${first.inventario?.modelo ?? 'Material'}`
                    : 'Revisa la bandeja de Devoluciones',
            });
        }

        seenDevolucionesRef.current = new Set(currentPendientes.map(d => d.id));
    }, [initialDevoluciones, triggerChime, pushToast]);

    useEffect(() => {
        setAllDevolucionesLogistica(initialDevolucionesLogistica);

        const brandNew = initialDevolucionesLogistica.filter(d => !seenCustodiaRef.current.has(d.custodiaId));
        if (brandNew.length > 0) {
            setNewArrivalIds(prev => {
                const next = new Set(prev);
                brandNew.forEach(d => next.add(d.custodiaId));
                return next;
            });
            triggerChime('devolucion');

            const first = brandNew[0];
            pushToast({
                id: first.custodiaId,
                kind: 'logistica',
                bandeja: 'logistica_inversa',
                title: `Reingreso de proyecto · ${first.tecnicoNombre}`,
                subtitle: `${first.cantidad}× ${first.modelo} (${first.proyectoNombre})`,
            });
        }

        seenCustodiaRef.current = new Set(initialDevolucionesLogistica.map(d => d.custodiaId));
    }, [initialDevolucionesLogistica, triggerChime, pushToast]);

    useEffect(() => {
        setAllLotesLogistica(initialLotesLogistica);

        const brandNew = initialLotesLogistica.filter(l => !seenLotesRef.current.has(l.loteId));
        if (brandNew.length > 0) {
            setNewArrivalIds(prev => {
                const next = new Set(prev);
                brandNew.forEach(l => next.add(l.loteId));
                return next;
            });
            triggerChime('devolucion');

            const first = brandNew[0];
            pushToast({
                id: first.loteId,
                kind: 'logistica',
                bandeja: 'logistica_inversa',
                title: `Paquete de devolución · ${first.tecnicoNombre}`,
                subtitle: `${first.totalUnidades} uds. desde ${first.proyectoNombre}`,
            });
        }

        seenLotesRef.current = new Set(initialLotesLogistica.map(l => l.loteId));
    }, [initialLotesLogistica, triggerChime, pushToast]);

    const scheduleRefresh = useCallback(() => {
        if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = setTimeout(() => {
            setIsSyncing(true);
            router.refresh();
        }, 450);
    }, [router]);

    const handleRefresh = useCallback(() => {
        setIsSyncing(true);
        router.refresh();
    }, [router]);

    // ── Supabase Realtime (al instante) + Snapshot liviano de respaldo (cada 15s) ──
    useEffect(() => {
        const supabase = createClient();

        const channel = supabase
            .channel('bodega-solicitudes-live')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'solicitudes_materiales' }, scheduleRefresh)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'solicitudes_devoluciones' }, scheduleRefresh)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'proyecto_material_custodia' }, scheduleRefresh)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'proyecto_devolucion_lotes' }, scheduleRefresh)
            .subscribe((status) => {
                if (status === 'SUBSCRIBED') {
                    setRealtimeStatus('connected');
                } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
                    setRealtimeStatus('fallback');
                }
            });

        // Snapshot liviano cada 15s (solo UUIDs): garantiza detección y sonido incluso
        // si alguna tabla aún no tiene Realtime activado o si hubo un microcorte de red.
        const pollSnapshot = async () => {
            if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
            const res = await checkPendientesSnapshotAction();
            if (!res.data) return;

            const hasDiff = (ids: string[], known: Set<string>) =>
                ids.length !== known.size || ids.some(id => !known.has(id));

            if (
                hasDiff(res.data.entregas,     seenEntregasRef.current) ||
                hasDiff(res.data.devoluciones, seenDevolucionesRef.current) ||
                hasDiff(res.data.custodia,     seenCustodiaRef.current) ||
                hasDiff(res.data.lotes,        seenLotesRef.current)
            ) {
                scheduleRefresh();
            } else {
                setLastSyncAt(new Date());
            }
        };

        const intervalId = setInterval(pollSnapshot, 15_000);
        const onVisibility = () => {
            if (document.visibilityState === 'visible') {
                pollSnapshot();
            }
        };
        document.addEventListener('visibilitychange', onVisibility);

        return () => {
            clearInterval(intervalId);
            document.removeEventListener('visibilitychange', onVisibility);
            if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
            supabase.removeChannel(channel);
        };
    }, [scheduleRefresh]);

    // ── Handlers de audio ────────────────────────────────────────────────────
    const handleUnlockAndTest = useCallback(async () => {
        const ok = await unlockAudio();
        setAudioUnlocked(ok);
        updateSoundPrefs({ enabled: true });
        await playFriendlyChime('entrega', prefsRef.current.tone, prefsRef.current.volume);
    }, [updateSoundPrefs]);

    const handleToggleEnabled = useCallback(async () => {
        const nextEnabled = !prefsRef.current.enabled;
        updateSoundPrefs({ enabled: nextEnabled });
        if (nextEnabled) {
            const ok = await unlockAudio();
            setAudioUnlocked(ok);
            await playFriendlyChime('entrega', prefsRef.current.tone, prefsRef.current.volume);
        }
    }, [updateSoundPrefs]);

    const handleTestTone = useCallback(async (tone?: SoundToneId, kind: 'entrega' | 'devolucion' = 'entrega') => {
        const ok = await unlockAudio();
        setAudioUnlocked(ok);
        await playFriendlyChime(kind, tone ?? prefsRef.current.tone, prefsRef.current.volume);
    }, []);

    // ── Conteos globales ─────────────────────────────────────────────────────
    const pendientesEntregas = useMemo(
        () => allSolicitudes.filter(s => s.estado === 'pendiente').length,
        [allSolicitudes]
    );
    const pendientesDevoluciones = useMemo(
        () => allDevoluciones.filter(d => d.estado === 'pendiente').length,
        [allDevoluciones]
    );
    const pendientesLogistica = allDevolucionesLogistica.length + allLotesLogistica.length;

    const totalAprobadas = bandeja === 'entregas' ? totalSolicitudesAprobadas : totalDevolucionesAprobadas;
    const totalRechazadas = bandeja === 'entregas' ? totalSolicitudesRechazadas : totalDevolucionesRechazadas;
    const pendientesBandeja = bandeja === 'entregas' ? pendientesEntregas : pendientesDevoluciones;

    const counts = {
        todas:     pendientesBandeja + totalAprobadas + totalRechazadas,
        pendiente: pendientesBandeja,
        aprobada:  totalAprobadas,
        rechazada: totalRechazadas,
    };

    // ── Filtrado (estado + origen + búsqueda) ────────────────────────────────
    const q = searchQuery.trim().toLowerCase();

    const entregasFiltradas = useMemo(() => {
        return allSolicitudes.filter(s => {
            if (filtro !== 'todas' && s.estado !== filtro) return false;
            if (origenFiltro === 'ticket' && s.tipo_solicitud === 'proyecto') return false;
            if (origenFiltro === 'proyecto' && s.tipo_solicitud !== 'proyecto') return false;
            if (!q) return true;

            const tecnico = (s.tecnico?.full_name ?? '').toLowerCase();
            const ticketNum = s.ticket ? `nc-${s.ticket.numero_ticket}` : '';
            const ticketRaw = s.ticket ? String(s.ticket.numero_ticket) : '';
            const ticketTitulo = (s.ticket?.titulo ?? '').toLowerCase();
            const proyecto = (s.proyecto?.nombre ?? '').toLowerCase();
            const matchItem = s.solicitud_items.some(it => {
                const mod = (it.inventario?.modelo ?? it.proyecto_equipamiento?.inventario?.modelo ?? '').toLowerCase();
                const fam = (it.inventario?.familia ?? it.proyecto_equipamiento?.inventario?.familia_obj?.nombre ?? '').toLowerCase();
                const sn = (it.inventario?.numero_serie ?? '').toLowerCase();
                return mod.includes(q) || fam.includes(q) || sn.includes(q);
            });

            return (
                tecnico.includes(q) ||
                ticketNum.includes(q) ||
                ticketRaw.includes(q) ||
                ticketTitulo.includes(q) ||
                proyecto.includes(q) ||
                matchItem
            );
        });
    }, [allSolicitudes, filtro, origenFiltro, q]);

    const devolucionesFiltradas = useMemo(() => {
        return allDevoluciones.filter(d => {
            if (filtro !== 'todas' && d.estado !== filtro) return false;
            if (!q) return true;

            const tecnico = (d.tecnico?.full_name ?? '').toLowerCase();
            const ticketNum = d.ticket ? `nc-${d.ticket.numero_ticket}` : '';
            const ticketRaw = d.ticket ? String(d.ticket.numero_ticket) : '';
            const ticketTitulo = (d.ticket?.titulo ?? '').toLowerCase();
            const modelo = (d.inventario?.modelo ?? '').toLowerCase();
            const sn = (d.inventario?.numero_serie ?? '').toLowerCase();
            const motivo = (d.motivo ?? '').toLowerCase();

            return (
                tecnico.includes(q) ||
                ticketNum.includes(q) ||
                ticketRaw.includes(q) ||
                ticketTitulo.includes(q) ||
                modelo.includes(q) ||
                sn.includes(q) ||
                motivo.includes(q)
            );
        });
    }, [allDevoluciones, filtro, q]);

    // ── Load More ────────────────────────────────────────────────────────────
    const dataset = bandeja === 'entregas' ? allSolicitudes : allDevoluciones;
    const loadedAprobadas = dataset.filter(s => s.estado === 'aprobada').length;
    const loadedRechazadas = dataset.filter(s => s.estado === 'rechazada').length;
    const hasMoreAprobadas = loadedAprobadas < totalAprobadas;
    const hasMoreRechazadas = loadedRechazadas < totalRechazadas;
    const hasMore =
        (filtro === 'aprobada'  && hasMoreAprobadas)  ||
        (filtro === 'rechazada' && hasMoreRechazadas) ||
        (filtro === 'todas'     && (hasMoreAprobadas || hasMoreRechazadas));

    async function handleLoadMore() {
        setLoadingMore(true);
        const tabla = bandeja === 'entregas' ? 'solicitudes_materiales' : 'solicitudes_devoluciones';
        const estadoToLoad: 'aprobada' | 'rechazada' =
            (filtro === 'rechazada' || !hasMoreAprobadas) ? 'rechazada' : 'aprobada';
        const loadedForEstado = estadoToLoad === 'aprobada' ? loadedAprobadas : loadedRechazadas;
        const page = Math.floor(loadedForEstado / 30);

        const result = await loadMoreHistorialAction(tabla, estadoToLoad, page);
        if (!result.error && result.data.length > 0) {
            if (bandeja === 'entregas') {
                setAllSolicitudes(prev => [...prev, ...(result.data as Solicitud[])]);
            } else {
                setAllDevoluciones(prev => [...prev, ...(result.data as Devolucion[])]);
            }
        }
        setLoadingMore(false);
    }

    const selectBandeja = (next: BandejaTipo, goPending = false) => {
        setBandeja(next);
        if (goPending) setFiltro('pendiente');
    };

    const filtrosEstado: { key: FiltroEstado; label: string; count: number; color: string }[] = [
        { key: 'pendiente', label: 'Pendientes', count: counts.pendiente, color: 'amber' },
        { key: 'aprobada',  label: 'Aprobadas',  count: counts.aprobada,  color: 'emerald' },
        { key: 'rechazada', label: 'Rechazadas', count: counts.rechazada, color: 'red' },
        { key: 'todas',     label: 'Todas',      count: counts.todas,     color: 'slate' },
    ];

    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">

            {/* Breadcrumb */}
            <nav className="flex items-center gap-2 text-sm">
                <Link href="/dashboard/admin/bodegas" className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-600 transition-colors font-medium">
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Bodegas
                </Link>
                <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
                <span className="font-black text-slate-700">Solicitudes</span>
            </nav>

            {/* Header + Barra en vivo y sonido */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                <div className="flex items-center gap-3.5">
                    <div className="p-3 bg-emerald-100 rounded-2xl shrink-0">
                        <PackageCheck className="w-7 h-7 text-emerald-600" />
                    </div>
                    <div>
                        <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Mesón de Bodega</p>
                        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                            Solicitudes y Devoluciones
                        </h1>
                        <p className="text-sm text-slate-500 mt-0.5">
                            Despacho de materiales y recepción de reingresos en tiempo real.
                        </p>
                    </div>
                </div>

                <SolicitudesLiveBar
                    prefs={soundPrefs}
                    audioUnlocked={audioUnlocked}
                    realtimeStatus={realtimeStatus}
                    isSyncing={isSyncing}
                    lastSyncAt={lastSyncAt}
                    onToggleEnabled={handleToggleEnabled}
                    onUnlockAndTest={handleUnlockAndTest}
                    onTestTone={handleTestTone}
                    onUpdatePrefs={updateSoundPrefs}
                    onManualRefresh={handleRefresh}
                />
            </div>

            {/* ── Tarjetas resumen / Selector de bandeja (estilo ERP estándar) ── */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                    type="button"
                    onClick={() => selectBandeja('entregas', true)}
                    className={`group text-left rounded-2xl p-4 border transition-all cursor-pointer ${
                        bandeja === 'entregas'
                            ? 'bg-white border-emerald-400 ring-2 ring-emerald-500/15 shadow-sm'
                            : 'bg-white/80 border-slate-200 hover:border-slate-300 hover:bg-white'
                    }`}
                >
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-black uppercase tracking-widest text-slate-400">
                            Por Entregar
                        </span>
                        <span className={`p-1.5 rounded-lg transition-colors ${
                            bandeja === 'entregas' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500 group-hover:bg-emerald-50 group-hover:text-emerald-600'
                        }`}>
                            <PackageCheck className="w-4 h-4" />
                        </span>
                    </div>
                    <div className="flex items-baseline gap-2">
                        <span className={`text-2xl font-black tabular-nums ${pendientesEntregas > 0 ? 'text-slate-900' : 'text-slate-400'}`}>
                            {pendientesEntregas}
                        </span>
                        <span className="text-xs font-semibold text-slate-500">
                            pendiente{pendientesEntregas !== 1 ? 's' : ''}
                        </span>
                        {pendientesEntregas > 0 && (
                            <span className="ml-auto w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                        )}
                    </div>
                    <p className="text-xs text-slate-400 mt-1">Retiros de tickets y proyectos</p>
                </button>

                <button
                    type="button"
                    onClick={() => selectBandeja('devoluciones', true)}
                    className={`group text-left rounded-2xl p-4 border transition-all cursor-pointer ${
                        bandeja === 'devoluciones'
                            ? 'bg-white border-indigo-400 ring-2 ring-indigo-500/15 shadow-sm'
                            : 'bg-white/80 border-slate-200 hover:border-slate-300 hover:bg-white'
                    }`}
                >
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-black uppercase tracking-widest text-slate-400">
                            Devoluciones Tickets
                        </span>
                        <span className={`p-1.5 rounded-lg transition-colors ${
                            bandeja === 'devoluciones' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-500 group-hover:bg-indigo-50 group-hover:text-indigo-600'
                        }`}>
                            <Undo2 className="w-4 h-4" />
                        </span>
                    </div>
                    <div className="flex items-baseline gap-2">
                        <span className={`text-2xl font-black tabular-nums ${pendientesDevoluciones > 0 ? 'text-slate-900' : 'text-slate-400'}`}>
                            {pendientesDevoluciones}
                        </span>
                        <span className="text-xs font-semibold text-slate-500">
                            pendiente{pendientesDevoluciones !== 1 ? 's' : ''}
                        </span>
                        {pendientesDevoluciones > 0 && (
                            <span className="ml-auto w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
                        )}
                    </div>
                    <p className="text-xs text-slate-400 mt-1">Reingresos desde mochila técnica</p>
                </button>

                <button
                    type="button"
                    onClick={() => selectBandeja('logistica_inversa')}
                    className={`group text-left rounded-2xl p-4 border transition-all cursor-pointer ${
                        bandeja === 'logistica_inversa'
                            ? 'bg-white border-orange-400 ring-2 ring-orange-500/15 shadow-sm'
                            : 'bg-white/80 border-slate-200 hover:border-slate-300 hover:bg-white'
                    }`}
                >
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-black uppercase tracking-widest text-slate-400">
                            Reingresos Proyectos
                        </span>
                        <span className={`p-1.5 rounded-lg transition-colors ${
                            bandeja === 'logistica_inversa' ? 'bg-orange-100 text-orange-700' : 'bg-slate-100 text-slate-500 group-hover:bg-orange-50 group-hover:text-orange-600'
                        }`}>
                            <ArrowLeftRight className="w-4 h-4" />
                        </span>
                    </div>
                    <div className="flex items-baseline gap-2">
                        <span className={`text-2xl font-black tabular-nums ${pendientesLogistica > 0 ? 'text-slate-900' : 'text-slate-400'}`}>
                            {pendientesLogistica}
                        </span>
                        <span className="text-xs font-semibold text-slate-500">
                            en tránsito
                        </span>
                        {pendientesLogistica > 0 && (
                            <span className="ml-auto w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
                        )}
                    </div>
                    <p className="text-xs text-slate-400 mt-1">Paquetes y logística inversa</p>
                </button>
            </div>

            {/* ── Barra de herramientas: Buscador + Filtros ──────────────────── */}
            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs space-y-3">
                <div className="flex flex-col md:flex-row md:items-center gap-3">
                    {/* Buscador rápido */}
                    <div className="relative flex-1">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            placeholder="Buscar por técnico, NC-, proyecto, modelo o N/S…"
                            className="w-full pl-10 pr-9 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 rounded-md cursor-pointer"
                                aria-label="Limpiar búsqueda"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>

                    {/* Filtro por origen (solo en Entregas) */}
                    {bandeja === 'entregas' && (
                        <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl shrink-0 self-start md:self-auto">
                            {([
                                { key: 'todos',    label: 'Todos',     icon: null },
                                { key: 'ticket',   label: 'Tickets',   icon: TicketIcon },
                                { key: 'proyecto', label: 'Proyectos', icon: FolderKanban },
                            ] as const).map(({ key, label, icon: Icon }) => {
                                const active = origenFiltro === key;
                                return (
                                    <button
                                        key={key}
                                        type="button"
                                        onClick={() => setOrigenFiltro(key)}
                                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                            active
                                                ? 'bg-white text-slate-900 shadow-xs'
                                                : 'text-slate-500 hover:text-slate-800'
                                        }`}
                                    >
                                        {Icon && <Icon className="w-3.5 h-3.5" />}
                                        {label}
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Filtros de estado (Entregas / Devoluciones) */}
                {bandeja !== 'logistica_inversa' && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                        {filtrosEstado.map(f => {
                            const isActive = filtro === f.key;
                            const colorMap: Record<string, string> = {
                                amber:   isActive ? 'bg-amber-500 text-white border-amber-500 shadow-xs'   : 'bg-white text-amber-700 border-amber-200 hover:bg-amber-50',
                                emerald: isActive ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs' : 'bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50',
                                red:     isActive ? 'bg-red-500 text-white border-red-500 shadow-xs'       : 'bg-white text-red-600 border-red-200 hover:bg-red-50',
                                slate:   isActive ? 'bg-slate-900 text-white border-slate-900 shadow-xs'   : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50',
                            };
                            return (
                                <button
                                    key={f.key}
                                    type="button"
                                    onClick={() => setFiltro(f.key)}
                                    className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border text-xs font-black transition-all cursor-pointer ${colorMap[f.color]}`}
                                >
                                    {f.label}
                                    <span className={`min-w-[20px] text-center px-1.5 py-0.5 rounded-full text-[10px] font-black tabular-nums ${
                                        isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                                    }`}>
                                        {f.count}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* ── Contenido principal según bandeja ──────────────────────────── */}
            {bandeja === 'logistica_inversa' ? (
                <BandejaLogisticaInversa
                    devoluciones={allDevolucionesLogistica}
                    lotes={allLotesLogistica}
                    bodegas={bodegasCentrales}
                    searchQuery={searchQuery}
                    newArrivalIds={newArrivalIds}
                    onDismissNew={dismissNew}
                    onRefresh={handleRefresh}
                />
            ) : bandeja === 'entregas' ? (
                entregasFiltradas.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-200 p-14 text-center shadow-xs">
                        <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-3">
                            <PackageCheck className="w-7 h-7 text-slate-400" />
                        </div>
                        <h3 className="text-base font-black text-slate-800 mb-1">
                            {q
                                ? 'Sin resultados para tu búsqueda'
                                : filtro === 'pendiente'
                                    ? 'Todo al día — sin solicitudes pendientes'
                                    : `No hay solicitudes ${filtro === 'todas' ? '' : filtro + 's'}`
                            }
                        </h3>
                        <p className="text-sm font-medium text-slate-400">
                            {q
                                ? `No se encontraron coincidencias para "${searchQuery}".`
                                : filtro === 'pendiente'
                                    ? 'Cuando un técnico solicite materiales, sonará un aviso y aparecerá aquí al instante.'
                                    : 'Prueba cambiando el filtro superior.'}
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            {entregasFiltradas.map(sol => (
                                <SolicitudCard
                                    key={sol.id}
                                    solicitud={sol}
                                    bodegasCentrales={bodegasCentrales}
                                    isNew={newArrivalIds.has(sol.id)}
                                    onDismissNew={dismissNew}
                                    onRefresh={handleRefresh}
                                />
                            ))}
                        </div>

                        {hasMore && !q && (
                            <div className="flex justify-center pt-2">
                                <button
                                    type="button"
                                    onClick={handleLoadMore}
                                    disabled={loadingMore}
                                    className="inline-flex items-center gap-2 px-5 py-2.5 border border-slate-200 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50 transition-colors bg-white shadow-xs cursor-pointer"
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
                )
            ) : (
                devolucionesFiltradas.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-200 p-14 text-center shadow-xs">
                        <div className="w-14 h-14 rounded-2xl bg-indigo-50 flex items-center justify-center mx-auto mb-3">
                            <Undo2 className="w-7 h-7 text-indigo-400" />
                        </div>
                        <h3 className="text-base font-black text-slate-800 mb-1">
                            {q
                                ? 'Sin resultados para tu búsqueda'
                                : filtro === 'pendiente'
                                    ? 'Sin devoluciones pendientes'
                                    : `No hay devoluciones ${filtro === 'todas' ? '' : filtro + 's'}`
                            }
                        </h3>
                        <p className="text-sm font-medium text-slate-400">
                            {q
                                ? `No se encontraron coincidencias para "${searchQuery}".`
                                : filtro === 'pendiente'
                                    ? 'Cuando un técnico solicite devolver materiales de un ticket, aparecerá aquí.'
                                    : 'Prueba cambiando el filtro superior.'}
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            {devolucionesFiltradas.map(dev => (
                                <DevolucionCard
                                    key={dev.id}
                                    devolucion={dev}
                                    bodegasCentrales={bodegasCentrales}
                                    isNew={newArrivalIds.has(dev.id)}
                                    onDismissNew={dismissNew}
                                    onRefresh={handleRefresh}
                                />
                            ))}
                        </div>

                        {hasMore && !q && (
                            <div className="flex justify-center pt-2">
                                <button
                                    type="button"
                                    onClick={handleLoadMore}
                                    disabled={loadingMore}
                                    className="inline-flex items-center gap-2 px-5 py-2.5 border border-slate-200 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50 transition-colors bg-white shadow-xs cursor-pointer"
                                >
                                    {loadingMore
                                        ? <Loader2 className="w-4 h-4 animate-spin" />
                                        : <Undo2 className="w-4 h-4" />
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
                )
            )}

            {/* ── Avisos flotantes compactos cuando llegan nuevas solicitudes ── */}
            <div className="fixed bottom-5 right-5 z-[250] flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none">
                <AnimatePresence>
                    {toasts.map(toast => {
                        const accent =
                            toast.kind === 'entrega'
                                ? { ring: 'border-emerald-200', iconBg: 'bg-emerald-100 text-emerald-700', btn: 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100' }
                                : toast.kind === 'devolucion'
                                    ? { ring: 'border-indigo-200', iconBg: 'bg-indigo-100 text-indigo-700', btn: 'text-indigo-700 bg-indigo-50 hover:bg-indigo-100' }
                                    : { ring: 'border-orange-200', iconBg: 'bg-orange-100 text-orange-700', btn: 'text-orange-700 bg-orange-50 hover:bg-orange-100' };

                        return (
                            <motion.div
                                key={toast.id}
                                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: 12, scale: 0.96 }}
                                transition={{ duration: 0.2 }}
                                className={`pointer-events-auto bg-white/95 backdrop-blur-md border ${accent.ring} rounded-2xl shadow-xl p-3.5 flex items-center gap-3`}
                            >
                                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${accent.iconBg}`}>
                                    <BellRing className="w-4 h-4" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-xs font-black text-slate-900 truncate">{toast.title}</p>
                                    <p className="text-xs text-slate-500 font-medium truncate">{toast.subtitle}</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        selectBandeja(toast.bandeja, true);
                                        setSearchQuery('');
                                        setToasts(prev => prev.filter(t => t.id !== toast.id));
                                    }}
                                    className={`px-2.5 py-1.5 rounded-lg text-xs font-black transition-colors shrink-0 cursor-pointer ${accent.btn}`}
                                >
                                    Ver
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))}
                                    className="p-1 text-slate-400 hover:text-slate-600 rounded-md shrink-0 cursor-pointer"
                                    aria-label="Cerrar aviso"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            </motion.div>
                        );
                    })}
                </AnimatePresence>
            </div>
        </div>
    );
}
