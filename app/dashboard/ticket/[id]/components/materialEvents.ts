// Clasifica los mensajes del historial que en realidad son eventos de
// materiales / aprobaciones / viáticos, para sacarlos de la conversación y
// mostrarlos en el apartado "Solicitudes" del ticket.
//
// Los mensajes nuevos traen `tipo_evento`; los antiguos se reconocen por el
// HTML que generaban las acciones del servidor.

export type MaterialEventKind =
    | 'solicitud_pendiente'
    | 'solicitud_aprobada'
    | 'devolucion_aprobada'
    | 'material_reservado'
    | 'viatico';

const KINDS: MaterialEventKind[] = [
    'solicitud_pendiente',
    'solicitud_aprobada',
    'devolucion_aprobada',
    'material_reservado',
    'viatico',
];

export function getMaterialEventKind(msg: any): MaterialEventKind | null {
    if (msg?.tipo_evento && (KINDS as string[]).includes(msg.tipo_evento)) {
        return msg.tipo_evento as MaterialEventKind;
    }
    const html: string = msg?.mensaje || '';
    if (!html) return null;
    if (html.includes('Solicitud de Materiales Enviada')) return 'solicitud_pendiente';
    if (html.includes('Solicitud Aprobada') && html.includes('Materiales despachados')) return 'solicitud_aprobada';
    if (html.includes('Devolución Aprobada') && html.includes('reingresado a bodega')) return 'devolucion_aprobada';
    if (html.includes('>Equipo Reservado<') || html.includes('>Equipos Reservados<')) return 'material_reservado';
    if (msg?.es_sistema && /^Viático de \$\d+ asignado\./.test(html)) return 'viatico';
    return null;
}

const stripTags = (s: string) =>
    s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

/** Comentario escrito por bodega al aprobar (solo vive en el mensaje). */
export function extractComentario(html: string): string | null {
    const m = html.match(/Comentario:<\/(?:b|strong)>\s*([\s\S]*?)<\/p>/i);
    return m ? stripTags(m[1]) || null : null;
}

/** Líneas de material de un mensaje de "Equipo(s) Reservado(s)". */
export function extractReservaLineas(html: string): string[] {
    const lis = [...html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map(m => stripTags(m[1])).filter(Boolean);
    if (lis.length > 0) return lis;
    // Formato antiguo de un solo ítem
    const single = html.match(/font-black text-slate-800">([^<]+)<\/span>/);
    const familia = html.match(/capitalize mt-0\.5">([^<]+)<\/span>/);
    const sn = html.match(/SN:\s*([^<]+)<\/span>/);
    if (single) {
        return [[single[1].trim(), familia?.[1]?.trim(), sn ? `SN: ${sn[1].trim()}` : null].filter(Boolean).join(' · ')];
    }
    const txt = stripTags(html);
    return txt ? [txt] : [];
}

export function parseViatico(text: string): { monto: number; comentario: string } | null {
    const m = text.match(/Viático de \$(\d+) asignado\. Comentario: ([\s\S]*)/);
    if (!m) return null;
    return { monto: parseInt(m[1], 10), comentario: m[2].trim() };
}
