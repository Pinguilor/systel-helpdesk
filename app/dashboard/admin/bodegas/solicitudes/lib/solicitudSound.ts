'use client';

/**
 * Motor de alertas sonoras amistosas para la bandeja de Solicitudes (Bodega).
 * Usa Web Audio API (sin archivos MP3 externos ni dependencias de red):
 * produce timbres cálidos y claros, diferenciando entregas vs devoluciones.
 */

export type SoundToneId = 'campanilla' | 'timbre' | 'marimba';

export interface SoundPrefs {
    enabled: boolean;
    tone: SoundToneId;
    volume: number; // 0.2 – 1.0
    alertOnReturns: boolean;
}

export const DEFAULT_SOUND_PREFS: SoundPrefs = {
    enabled: true,
    tone: 'campanilla',
    volume: 0.75,
    alertOnReturns: true,
};

export const SOUND_TONES: { id: SoundToneId; label: string; description: string }[] = [
    { id: 'campanilla', label: 'Campanilla suave',  description: 'Tres notas ascendentes cálidas' },
    { id: 'timbre',     label: 'Timbre de mesón',   description: 'Clásico ding-dong amigable' },
    { id: 'marimba',    label: 'Acorde marimba',    description: 'Tono dulce y resonante' },
];

const STORAGE_KEY = 'systel_bodega_sound_prefs_v1';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!sharedAudioCtx) {
        sharedAudioCtx = new Ctx();
    }
    return sharedAudioCtx;
}

export function loadSoundPrefs(): SoundPrefs {
    if (typeof window === 'undefined') return DEFAULT_SOUND_PREFS;
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return DEFAULT_SOUND_PREFS;
        const parsed = JSON.parse(raw) as Partial<SoundPrefs>;
        return {
            enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_SOUND_PREFS.enabled,
            tone: parsed.tone && SOUND_TONES.some(t => t.id === parsed.tone) ? parsed.tone : DEFAULT_SOUND_PREFS.tone,
            volume: typeof parsed.volume === 'number' ? Math.min(1, Math.max(0.2, parsed.volume)) : DEFAULT_SOUND_PREFS.volume,
            alertOnReturns: typeof parsed.alertOnReturns === 'boolean' ? parsed.alertOnReturns : DEFAULT_SOUND_PREFS.alertOnReturns,
        };
    } catch {
        return DEFAULT_SOUND_PREFS;
    }
}

export function saveSoundPrefs(prefs: SoundPrefs) {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
        // Ignorar errores de storage privado
    }
}

export function isAudioUnlocked(): boolean {
    return !!sharedAudioCtx && sharedAudioCtx.state === 'running';
}

/**
 * Desbloquea el AudioContext tras un gesto del usuario (clic/tecla).
 * Devuelve true si quedó listo para reproducir sin restricciones.
 */
export async function unlockAudio(): Promise<boolean> {
    const ctx = getAudioContext();
    if (!ctx) return false;
    try {
        if (ctx.state === 'suspended') {
            await ctx.resume();
        }
        return ctx.state === 'running';
    } catch {
        return false;
    }
}

function playNote(
    ctx: AudioContext,
    freq: number,
    startTime: number,
    duration: number,
    peakGain: number,
    type: OscillatorType = 'sine',
    harmonicRatio = 2,
    harmonicGain = 0.14,
) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    // Envolvente suave tipo campanilla / marimba (sin clic al inicio ni al final)
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.03);

    // Armónico sutil para darle calidez y presencia incluso en parlantes pequeños de oficina
    if (harmonicGain > 0) {
        const overtone = ctx.createOscillator();
        const overtoneGain = ctx.createGain();
        overtone.type = 'sine';
        overtone.frequency.setValueAtTime(freq * harmonicRatio, startTime);

        overtoneGain.gain.setValueAtTime(0.0001, startTime);
        overtoneGain.gain.linearRampToValueAtTime(peakGain * harmonicGain, startTime + 0.012);
        overtoneGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration * 0.55);

        overtone.connect(overtoneGain);
        overtoneGain.connect(ctx.destination);

        overtone.start(startTime);
        overtone.stop(startTime + duration * 0.6);
    }
}

/**
 * Reproduce un sonido amistoso e inconfundible.
 * - kind = 'entrega': nueva solicitud de materiales (ascendente, alegre y clara).
 * - kind = 'devolucion': nueva devolución/reingreso (suave y diferenciable).
 * Devuelve true si el audio pudo reproducirse.
 */
export async function playFriendlyChime(
    kind: 'entrega' | 'devolucion' = 'entrega',
    tone: SoundToneId = 'campanilla',
    volume = 0.75,
): Promise<boolean> {
    const ctx = getAudioContext();
    if (!ctx) return false;

    try {
        if (ctx.state === 'suspended') {
            await ctx.resume();
        }
        if (ctx.state !== 'running') return false;

        const now = ctx.currentTime + 0.02;
        const v = Math.min(1, Math.max(0.15, volume)) * 0.28;

        if (kind === 'devolucion') {
            // Dos notas cálidas descendentes-suaves (A5 → E5) para distinguir devoluciones
            playNote(ctx, 880.0, now,        0.34, v * 0.85, 'sine', 2, 0.12);
            playNote(ctx, 659.25, now + 0.18, 0.50, v * 0.90, 'sine', 2, 0.10);
            return true;
        }

        if (tone === 'timbre') {
            // Ding-dong clásico amigable (G5 → E5 → G5 suave)
            playNote(ctx, 783.99, now,        0.42, v * 1.0, 'sine', 2, 0.16);
            playNote(ctx, 659.25, now + 0.22, 0.62, v * 0.95, 'sine', 2, 0.12);
            return true;
        }

        if (tone === 'marimba') {
            // Arpegio dulce de marimba (F5 → A5 → C6)
            playNote(ctx, 698.46,  now,        0.32, v * 0.90, 'triangle', 2, 0.08);
            playNote(ctx, 880.00,  now + 0.12, 0.34, v * 0.95, 'triangle', 2, 0.08);
            playNote(ctx, 1046.50, now + 0.24, 0.58, v * 1.00, 'sine',     2, 0.14);
            return true;
        }

        // 'campanilla' (default): arpegio cálido C5 → E5 → G5 → C6 breve y muy agradable
        playNote(ctx, 523.25,  now,        0.30, v * 0.85, 'sine', 2, 0.14);
        playNote(ctx, 659.25,  now + 0.13, 0.34, v * 0.92, 'sine', 2, 0.14);
        playNote(ctx, 783.99,  now + 0.26, 0.52, v * 1.00, 'sine', 2, 0.18);
        return true;
    } catch {
        return false;
    }
}
