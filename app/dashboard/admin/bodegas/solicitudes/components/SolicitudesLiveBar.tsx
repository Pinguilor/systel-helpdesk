'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
    Volume2, VolumeX, BellRing, RefreshCw, SlidersHorizontal,
    Check, Radio, WifiOff,
} from 'lucide-react';
import {
    SOUND_TONES,
    type SoundPrefs,
    type SoundToneId,
} from '../lib/solicitudSound';

interface Props {
    prefs: SoundPrefs;
    audioUnlocked: boolean;
    realtimeStatus: 'connecting' | 'connected' | 'fallback';
    isSyncing: boolean;
    lastSyncAt: Date | null;
    onToggleEnabled: () => void;
    onUnlockAndTest: () => void;
    onTestTone: (tone?: SoundToneId, kind?: 'entrega' | 'devolucion') => void;
    onUpdatePrefs: (patch: Partial<SoundPrefs>) => void;
    onManualRefresh: () => void;
}

export function SolicitudesLiveBar({
    prefs,
    audioUnlocked,
    realtimeStatus,
    isSyncing,
    lastSyncAt,
    onToggleEnabled,
    onUnlockAndTest,
    onTestTone,
    onUpdatePrefs,
    onManualRefresh,
}: Props) {
    const [openSettings, setOpenSettings] = useState(false);
    const popoverRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!openSettings) return;
        const onClick = (e: MouseEvent) => {
            if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
                setOpenSettings(false);
            }
        };
        document.addEventListener('mousedown', onClick);
        return () => document.removeEventListener('mousedown', onClick);
    }, [openSettings]);

    const needsUnlock = prefs.enabled && !audioUnlocked;
    const syncLabel = lastSyncAt
        ? lastSyncAt.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        : '—';

    return (
        <div className="flex flex-wrap items-center gap-2">
            {/* Indicador de conexión en tiempo real */}
            <div
                title={
                    realtimeStatus === 'connected'
                        ? `Conectado en tiempo real · Última sincronización ${syncLabel}`
                        : `Sincronización automática activa · Última actualización ${syncLabel}`
                }
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors ${
                    realtimeStatus === 'connected'
                        ? 'bg-emerald-50/90 border-emerald-200 text-emerald-700'
                        : realtimeStatus === 'connecting'
                            ? 'bg-slate-50 border-slate-200 text-slate-600'
                            : 'bg-amber-50/80 border-amber-200 text-amber-700'
                }`}
            >
                {realtimeStatus === 'connected' ? (
                    <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                    </span>
                ) : realtimeStatus === 'connecting' ? (
                    <Radio className="w-3.5 h-3.5 animate-pulse text-slate-400" />
                ) : (
                    <WifiOff className="w-3.5 h-3.5 text-amber-500" />
                )}
                <span>{realtimeStatus === 'connected' ? 'En vivo' : realtimeStatus === 'connecting' ? 'Conectando…' : 'Auto-sync'}</span>
            </div>

            {/* Botón principal de Sonido (si el navegador bloquea autoplay, ofrece activarlo con 1 clic) */}
            {needsUnlock ? (
                <button
                    type="button"
                    onClick={onUnlockAndTest}
                    className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black shadow-sm transition-all active:scale-95 cursor-pointer"
                    title="Haz clic una vez para habilitar las alertas sonoras en este navegador"
                >
                    <BellRing className="w-3.5 h-3.5 animate-bounce" />
                    <span>Activar sonido</span>
                </button>
            ) : (
                <button
                    type="button"
                    onClick={onToggleEnabled}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                        prefs.enabled
                            ? 'bg-white border-emerald-200 text-emerald-700 hover:bg-emerald-50 shadow-xs'
                            : 'bg-slate-100 border-slate-200 text-slate-500 hover:bg-slate-200/70'
                    }`}
                    title={prefs.enabled ? 'Silenciar alertas sonoras' : 'Activar alertas sonoras'}
                >
                    {prefs.enabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-600" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
                    <span>{prefs.enabled ? 'Sonido activo' : 'Silenciado'}</span>
                </button>
            )}

            {/* Configurar / Probar sonido */}
            <div ref={popoverRef} className="relative">
                <button
                    type="button"
                    onClick={() => setOpenSettings(v => !v)}
                    className={`inline-flex items-center justify-center p-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                        openSettings
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                    title="Configurar tono y volumen de aviso"
                    aria-label="Configurar tono y volumen de aviso"
                >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                </button>

                {openSettings && (
                    <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl border border-slate-200 shadow-xl z-50 p-4 space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-xs font-black text-slate-900">Alerta sonora de bodega</p>
                                <p className="text-[11px] text-slate-500">Suena al llegar nuevas solicitudes</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => onTestTone(prefs.tone, 'entrega')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-[11px] font-black transition-colors cursor-pointer"
                            >
                                <BellRing className="w-3 h-3" />
                                Probar
                            </button>
                        </div>

                        {/* Selector de tono amistoso */}
                        <div className="space-y-1.5">
                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                                Tono de aviso
                            </p>
                            <div className="space-y-1">
                                {SOUND_TONES.map(t => {
                                    const active = prefs.tone === t.id;
                                    return (
                                        <button
                                            key={t.id}
                                            type="button"
                                            onClick={() => {
                                                onUpdatePrefs({ tone: t.id, enabled: true });
                                                onTestTone(t.id, 'entrega');
                                            }}
                                            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                                                active
                                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                                    : 'bg-white border-slate-100 hover:bg-slate-50 text-slate-700'
                                            }`}
                                        >
                                            <div className="min-w-0">
                                                <p className="text-xs font-bold leading-tight">{t.label}</p>
                                                <p className="text-[11px] text-slate-400 truncate">{t.description}</p>
                                            </div>
                                            {active && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Volumen */}
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                                    Volumen
                                </p>
                                <span className="text-[11px] font-bold text-slate-600 tabular-nums">
                                    {Math.round(prefs.volume * 100)}%
                                </span>
                            </div>
                            <input
                                type="range"
                                min={0.25}
                                max={1}
                                step={0.05}
                                value={prefs.volume}
                                onChange={e => onUpdatePrefs({ volume: Number(e.target.value) })}
                                onMouseUp={() => onTestTone(prefs.tone, 'entrega')}
                                onTouchEnd={() => onTestTone(prefs.tone, 'entrega')}
                                className="w-full accent-emerald-600 cursor-pointer"
                            />
                        </div>

                        {/* Sonar también en devoluciones */}
                        <label className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 cursor-pointer">
                            <div>
                                <p className="text-xs font-bold text-slate-700">Avisar en devoluciones</p>
                                <p className="text-[11px] text-slate-400">Usa un tono distinto al de entregas</p>
                            </div>
                            <input
                                type="checkbox"
                                checked={prefs.alertOnReturns}
                                onChange={e => onUpdatePrefs({ alertOnReturns: e.target.checked })}
                                className="w-4 h-4 rounded border-slate-300 accent-emerald-600 cursor-pointer"
                            />
                        </label>
                    </div>
                )}
            </div>

            {/* Refresco manual */}
            <button
                type="button"
                onClick={onManualRefresh}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                title={`Actualizar ahora (última sync: ${syncLabel})`}
            >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-indigo-600' : ''}`} />
                <span className="hidden sm:inline">Actualizar</span>
            </button>
        </div>
    );
}
