export interface Bodega {
    id: string;
    nombre: string;
    tipo: string;
}

export interface InvItem {
    id: string;
    modelo: string | null;
    familia: string | null;
    es_serializado: boolean;
    numero_serie: string | null;
    cantidad: number;
    bodega_actual?: { nombre: string } | null;
}

export interface SolicitudItem {
    id: string;
    cantidad: number;
    inventario: InvItem | null;
    proyecto_equipamiento?: {
        inventario?: {
            modelo: string;
            familia_obj?: { nombre: string };
            es_serializado: boolean;
        };
    };
}

export interface Solicitud {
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

export interface Devolucion {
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

export type BandejaTipo = 'entregas' | 'devoluciones' | 'logistica_inversa';
export type FiltroEstado = 'todas' | 'pendiente' | 'aprobada' | 'rechazada';
export type FiltroOrigen = 'todos' | 'ticket' | 'proyecto';

export interface LiveArrivalToast {
    id: string;
    kind: 'entrega' | 'devolucion' | 'logistica';
    title: string;
    subtitle: string;
    bandeja: BandejaTipo;
    createdAt: number;
}

export function timeAgo(dateStr: string): string {
    const diff = Math.max(0, (Date.now() - new Date(dateStr).getTime()) / 1000);
    if (diff < 60) return 'hace un momento';
    if (diff < 3600) return `hace ${Math.floor(diff / 60)} min`;
    if (diff < 86400) return `hace ${Math.floor(diff / 3600)} h`;
    return `hace ${Math.floor(diff / 86400)} d`;
}

export function formatHora(dateStr: string): string {
    return new Date(dateStr).toLocaleTimeString('es-CL', {
        hour: '2-digit',
        minute: '2-digit',
    });
}

export function isWaitingLong(dateStr: string, thresholdMinutes = 30): boolean {
    const mins = (Date.now() - new Date(dateStr).getTime()) / 60000;
    return mins >= thresholdMinutes;
}

export const ESTADO_CONFIG = {
    pendiente: {
        label: 'Pendiente',
        bg: 'bg-amber-50/80',
        border: 'border-amber-200',
        dot: 'bg-amber-400',
        text: 'text-amber-700',
        badge: 'bg-amber-50 text-amber-700 border-amber-200',
    },
    aprobada: {
        label: 'Aprobada',
        bg: 'bg-emerald-50/70',
        border: 'border-emerald-200',
        dot: 'bg-emerald-500',
        text: 'text-emerald-700',
        badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    rechazada: {
        label: 'Rechazada',
        bg: 'bg-red-50/70',
        border: 'border-red-200',
        dot: 'bg-red-400',
        text: 'text-red-700',
        badge: 'bg-red-50 text-red-700 border-red-200',
    },
} as const;
