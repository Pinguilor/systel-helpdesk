import { AlertCircle, Clock, Calendar, Activity, CheckCircle2, XCircle } from 'lucide-react';

// Colores y etiquetas de estado/prioridad compartidos por la cabecera y el panel.
// Línea Systel: superficies blancas, el color va solo en acentos.
export const ESTADOS: Record<string, { label: string; icon: any; pill: string; dot: string; bar: string }> = {
    esperando_agente: { label: 'Sin asignar', icon: AlertCircle, pill: 'bg-slate-100 text-slate-700 ring-slate-200', dot: 'bg-slate-400', bar: 'from-slate-300 to-slate-400' },
    abierto: { label: 'Abierto', icon: AlertCircle, pill: 'bg-sky-50 text-sky-700 ring-sky-200', dot: 'bg-sky-500', bar: 'from-sky-400 to-sky-500' },
    pendiente: { label: 'Pendiente', icon: Clock, pill: 'bg-orange-50 text-orange-700 ring-orange-200', dot: 'bg-orange-500', bar: 'from-orange-400 to-amber-400' },
    programado: { label: 'Programado', icon: Calendar, pill: 'bg-purple-50 text-purple-700 ring-purple-200', dot: 'bg-purple-500', bar: 'from-purple-400 to-fuchsia-400' },
    en_progreso: { label: 'En progreso', icon: Activity, pill: 'bg-indigo-50 text-indigo-700 ring-indigo-200', dot: 'bg-indigo-500', bar: 'from-indigo-500 to-sky-400' },
    resuelto: { label: 'Resuelto', icon: CheckCircle2, pill: 'bg-teal-50 text-teal-700 ring-teal-200', dot: 'bg-teal-500', bar: 'from-teal-400 to-emerald-400' },
    cerrado: { label: 'Cerrado', icon: CheckCircle2, pill: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500', bar: 'from-emerald-400 to-teal-400' },
    anulado: { label: 'Anulado', icon: XCircle, pill: 'bg-rose-50 text-rose-700 ring-rose-200', dot: 'bg-rose-500', bar: 'from-rose-400 to-rose-500' },
};

export const PRIORIDADES: Record<string, { label: string; chip: string }> = {
    baja: { label: 'Baja', chip: 'bg-sky-50 text-sky-700 ring-sky-200' },
    media: { label: 'Media', chip: 'bg-amber-50 text-amber-700 ring-amber-200' },
    alta: { label: 'Alta', chip: 'bg-rose-50 text-rose-700 ring-rose-200' },
    'crítica': { label: 'Crítica', chip: 'bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-200' },
};
export const isTerminalEstado = (estado: string) => ['cerrado', 'resuelto', 'anulado'].includes(estado);

export const fmtFechaCorta = (d?: string | null) =>
    d ? new Date(d).toLocaleString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';

export const haceCuanto = (d: string) => {
    const min = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000));
    if (min < 1) return 'recién';
    if (min < 60) return `hace ${min} min`;
    const h = Math.round(min / 60);
    if (h < 24) return `hace ${h} h`;
    const dias = Math.round(h / 24);
    return `hace ${dias} día${dias !== 1 ? 's' : ''}`;
};
