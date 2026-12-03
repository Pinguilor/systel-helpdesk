'use client';

import { useState } from 'react';
import { updateTicketPropertiesAction, assignTicketToMeAction, updateChildTicketDescription, setPendingWithReasonAction } from '../actions';
import Link from 'next/link';
import { AlertCircle, Clock, CheckCircle2, XCircle, ChevronDown, Activity, Flag, Calendar, Plus, Layers, Pencil, Banknote, Package, Users, Store, MapPin, Navigation, Lock, UserPlus } from 'lucide-react';
import { TicketStatus } from '@/types/database.types';
import { AssignMaterialModal } from './AssignMaterialModal';
import { AddChildTicketModal } from './AddChildTicketModal';
import { AsignarViaticoModal } from './AsignarViaticoModal';
import { PendingReasonModal } from './PendingReasonModal';

interface PackingItem {
    modelo: string;
    familia: string;
    solicitado: number;
    utilizado: number;
}

interface Props {
    ticket: any;
    isAgent: boolean;
    isAdmin?: boolean;
    userRole?: string;
    currentUserId?: string;
    agents?: any[];
    ayudantesInfo?: { id: string; full_name: string }[];
    inventarioCentral?: any[];
    packingList?: PackingItem[];
    inventarioTicket?: any[];
    childTickets?: any[];
}

export default function TicketSidebar({ ticket, isAgent, isAdmin, userRole = 'usuario', currentUserId, agents = [], ayudantesInfo = [], inventarioCentral = [], packingList = [], inventarioTicket = [], childTickets = [] }: Props) {
    const [isUpdating, setIsUpdating] = useState(false);
    const [sideError, setSideError] = useState<string | null>(null);
    const [showPendingModal, setShowPendingModal] = useState(false);
    const [showMaterialModal, setShowMaterialModal] = useState(false);
    const [showChildTicketModal, setShowChildTicketModal] = useState(false);
    const [showCloseModal, setShowCloseModal] = useState(false);
    const [showViaticoModal, setShowViaticoModal] = useState(false);
    const [childrenOpen, setChildrenOpen] = useState(false);
    const [packingOpen, setPackingOpen] = useState(false);
    const [viaticoOpen, setViaticoOpen] = useState(false);
    const [editingChildId, setEditingChildId] = useState<string | null>(null);
    const [editingDescription, setEditingDescription] = useState('');
    const [isSavingDesc, setIsSavingDesc] = useState(false);
    const [agentToConfirm, setAgentToConfirm] = useState<any>(null);

    const isSystemelStaff = ['admin', 'tecnico', 'coordinador', 'admin_bodega'].includes(userRole);

    const isTerminal = ['cerrado', 'resuelto', 'anulado'].includes(ticket.estado);

    // Hardcode possible states to make rendering easier
    const statuses: { id: TicketStatus, label: string, color: string, icon: any }[] = [
        { id: 'esperando_agente', label: 'Sin Asignar', color: 'bg-white text-slate-700 border-slate-300', icon: AlertCircle },
        { id: 'abierto', label: 'Abierto', color: 'bg-white text-sky-700 border-sky-300', icon: AlertCircle },
        { id: 'pendiente', label: 'Pendiente', color: 'bg-white text-orange-700 border-orange-300', icon: Clock },
        { id: 'programado', label: 'Programado', color: 'bg-white text-purple-700 border-purple-300', icon: Calendar },
        { id: 'en_progreso', label: 'En Progreso', color: 'bg-white text-indigo-700 border-indigo-300', icon: Activity },
        { id: 'cerrado', label: 'Cerrado', color: 'bg-white text-emerald-700 border-emerald-300', icon: CheckCircle2 },
        { id: 'anulado', label: 'Anulado', color: 'bg-white text-rose-700 border-rose-300', icon: XCircle }
    ];

    const priorities = [
        { id: 'baja', label: 'Baja', color: 'text-blue-600' },
        { id: 'media', label: 'Media', color: 'text-amber-500' },
        { id: 'alta', label: 'Alta', color: 'text-red-600' },
        { id: 'crítica', label: 'Crítica', color: 'text-purple-700' }
    ];

    const currentStatusMenu = statuses.find(s => s.id === ticket.estado) || statuses[0];
    const StatusIcon = currentStatusMenu.icon;

    const [statusOpen, setStatusOpen] = useState(false);
    const [agentOpen, setAgentOpen] = useState(false);

    const handleUpdate = async (field: 'estado' | 'prioridad', value: string) => {
        setIsUpdating(true);
        setStatusOpen(false);
        try {
            const updates = { [field]: value };
            const result = await updateTicketPropertiesAction(ticket.id, updates);
            if (result.error) {
                setSideError(result.error);
            }
        } catch (error) {
            console.error('Update failed', error);
        } finally {
            setIsUpdating(false);
        }
    };

    const handleStatusClick = (statusId: string) => {
        setStatusOpen(false);
        if (statusId === 'pendiente') {
            setShowPendingModal(true);
        } else {
            handleUpdate('estado', statusId);
        }
    };

    const handleAssignAgent = (agent: any) => {
        setAgentToConfirm(agent);
        setAgentOpen(false);
    };

    const confirmAgentAssignment = async () => {
        if (!agentToConfirm) return;
        setIsUpdating(true);
        try {
            const updates = { agente_asignado_id: agentToConfirm.id, estado: 'abierto' } as any;
            const result = await updateTicketPropertiesAction(ticket.id, updates);
            if (result.error) setSideError(result.error);
        } catch (error) {
            console.error(error);
        } finally {
            setIsUpdating(false);
            setAgentToConfirm(null);
        }
    };

    const startEditing = (child: any, e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setEditingChildId(child.id);
        setEditingDescription(child.descripcion || '');
    };

    const cancelEditing = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setEditingChildId(null);
        setEditingDescription('');
    };

    const saveEditing = async (childId: string, e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        
        if (!editingDescription.trim()) return;
        
        setIsSavingDesc(true);
        const result = await updateChildTicketDescription(childId, editingDescription);
        setIsSavingDesc(false);
        
        if (result?.error || result?.success === false) {
            setSideError(result.error || 'Error al actualizar descripción');
        } else {
            setEditingChildId(null);
        }
    };

    const editableEstado = (isAgent || isAdmin) && !isTerminal;
    const estadosDisponibles = statuses.filter(s => {
        // Cerrar va por el acta y anular por su modal con motivo (cabecera): no se ofrecen aquí.
        if (s.id === 'cerrado' || s.id === 'anulado') return false;
        if (isAgent && !isAdmin && ['anulado', 'esperando_agente', 'programado'].includes(s.id)) return false;
        return true;
    });
    const prioridadActual = priorities.find(p => p.id === ticket.prioridad);

    const viaticos = (isAdmin || isAgent)
        ? (ticket.ticket_messages || []).filter((m: any) => m.es_sistema && /Viático de \$\d+ asignado/.test(m.mensaje || ''))
        : [];
    const totalViaticos = viaticos.reduce((acc: number, m: any) => {
        const match = m.mensaje?.match(/Viático de \$(\d+) asignado/);
        return acc + (match ? parseInt(match[1], 10) : 0);
    }, 0);

    const totSolicitado = packingList.reduce((s, i) => s + i.solicitado, 0);
    const totUtilizado = packingList.reduce((s, i) => s + i.utilizado, 0);

    const acciones = [
        ...(isAgent && !isTerminal ? [{ key: 'material', label: 'Asignar material', icon: Package, tone: 'bg-slate-100 text-slate-600', onClick: () => setShowMaterialModal(true) }] : []),
        ...(isAdmin ? [{ key: 'viatico', label: 'Asignar viático', icon: Banknote, tone: 'bg-slate-100 text-slate-600', onClick: () => setShowViaticoModal(true) }] : []),
        ...(isAgent ? [{ key: 'hijo', label: 'Ticket adicional', icon: Plus, tone: 'bg-slate-100 text-slate-600', onClick: () => setShowChildTicketModal(true) }] : []),
    ];

    return (
        <div className="space-y-4 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto custom-scrollbar lg:pr-1 pb-1">
            {sideError && (
                <div className="flex items-start gap-2 rounded-2xl bg-rose-50 ring-1 ring-rose-200 p-3 text-xs font-semibold text-rose-700">
                    <XCircle className="w-4 h-4 shrink-0" />
                    <span className="flex-1">{sideError}</span>
                    <button onClick={() => setSideError(null)} className="text-rose-400 hover:text-rose-700" aria-label="Cerrar">✕</button>
                </div>
            )}

            {/* ESTADO Y PRIORIDAD */}
            <Card title="Estado" icon={Activity}>
                {editableEstado ? (
                    <div className="grid grid-cols-2 gap-1.5">
                        {estadosDisponibles.map(s => {
                            const Icon = s.icon;
                            const active = s.id === ticket.estado;
                            return (
                                <button
                                    key={s.id}
                                    type="button"
                                    disabled={isUpdating || active}
                                    onClick={() => handleStatusClick(s.id)}
                                    className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-bold transition ring-1 ${active
                                        ? `${s.color} border ring-0 shadow-sm`
                                        : 'bg-white text-slate-500 ring-slate-200 hover:ring-slate-300 hover:text-slate-800'} ${isUpdating && !active ? 'opacity-50' : ''}`}
                                >
                                    <Icon className="w-3.5 h-3.5 shrink-0" />
                                    <span className="truncate">{s.label}</span>
                                    {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-current" />}
                                </button>
                            );
                        })}
                    </div>
                ) : (
                    <div className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-sm font-bold ${currentStatusMenu.color}`}>
                        <StatusIcon className="w-4 h-4" /> {currentStatusMenu.label}
                    </div>
                )}

                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">Prioridad</span>
                    <span className={`inline-flex items-center gap-1.5 text-sm font-bold capitalize ${prioridadActual?.color ?? 'text-slate-700'}`}>
                        <Flag className="w-3.5 h-3.5" /> {prioridadActual?.label ?? ticket.prioridad}
                    </span>
                </div>
            </Card>

            {/* EQUIPO */}
            {(ticket.agente_asignado_id || isAdmin) && (
                <Card title="Equipo" icon={Users}>
                    <div className="flex items-center gap-3">
                        <div className={`h-10 w-10 rounded-full flex items-center justify-center font-black text-sm ${ticket.agente?.full_name ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-400'}`}>
                            {ticket.agente?.full_name?.charAt(0).toUpperCase() || '?'}
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Técnico a cargo</p>
                            <p className="text-sm font-bold text-slate-900 truncate">{ticket.agente?.full_name || 'Sin asignar'}</p>
                        </div>
                        {isTerminal && <span title="Asignación congelada para auditoría"><Lock className="w-4 h-4 text-slate-300" /></span>}
                        {isAdmin && !isTerminal && (
                            <div className="relative">
                                <button
                                    onClick={() => { setAgentOpen(!agentOpen); setStatusOpen(false); }}
                                    disabled={isUpdating}
                                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-indigo-600 hover:bg-indigo-50 transition"
                                >
                                    {ticket.agente_asignado_id ? 'Cambiar' : 'Asignar'} <ChevronDown className="w-3.5 h-3.5" />
                                </button>
                                {agentOpen && (
                                    <>
                                        <div className="fixed inset-0 z-30" onClick={() => setAgentOpen(false)} />
                                        <div className="absolute right-0 z-40 mt-2 w-64 bg-white rounded-2xl shadow-xl ring-1 ring-slate-200 py-1.5 max-h-64 overflow-y-auto">
                                            {agents.map(a => (
                                                <button
                                                    key={a.id}
                                                    onClick={() => handleAssignAgent(a)}
                                                    className="w-full flex items-center gap-2.5 text-left px-3 py-2 text-sm hover:bg-slate-50 transition"
                                                >
                                                    <span className="h-7 w-7 rounded-full bg-indigo-50 text-indigo-600 text-xs font-black flex items-center justify-center">{a.full_name?.charAt(0).toUpperCase()}</span>
                                                    <span className={`truncate ${ticket.agente_asignado_id === a.id ? 'font-bold text-indigo-700' : 'text-slate-700'}`}>{a.full_name}</span>
                                                </button>
                                            ))}
                                        </div>
                                    </>
                                )}
                            </div>
                        )}
                    </div>

                    {ayudantesInfo.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-slate-100">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">Técnicos ayudantes</p>
                            <div className="flex flex-wrap gap-1.5">
                                {ayudantesInfo.map(a => (
                                    <span key={a.id} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 text-slate-700 px-2.5 py-1 text-xs font-semibold">
                                        <span className="h-4 w-4 rounded-full bg-white ring-1 ring-slate-200 text-[9px] font-black flex items-center justify-center">{a.full_name?.charAt(0)}</span>
                                        {a.full_name}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}
                </Card>
            )}

            {/* ACCIONES RÁPIDAS */}
            {acciones.length > 0 && (
                <div className={`grid gap-2 ${acciones.length === 1 ? 'grid-cols-1' : acciones.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
                    {acciones.map(a => {
                        const Icon = a.icon;
                        return (
                            <button
                                key={a.key}
                                type="button"
                                onClick={a.onClick}
                                className="flex flex-col items-center gap-1.5 rounded-2xl bg-white ring-1 ring-slate-200 px-2 py-3 text-[11px] font-bold text-slate-700 shadow-sm hover:ring-slate-300 hover:text-slate-900 hover:-translate-y-0.5 active:translate-y-0 transition"
                            >
                                <span className={`h-9 w-9 rounded-xl flex items-center justify-center ${a.tone}`}><Icon className="w-4 h-4" /></span>
                                <span className="leading-tight text-center">{a.label}</span>
                            </button>
                        );
                    })}
                </div>
            )}

            {/* MATERIALES — solo personal Systel */}
            {isSystemelStaff && packingList.length > 0 && (
                <Card
                    title="Materiales"
                    icon={Package}
                    right={<span className="text-[11px] font-bold text-slate-400">{packingList.length} {packingList.length === 1 ? 'producto' : 'productos'}</span>}
                >
                    <div className="grid grid-cols-2 gap-2">
                        <div className="rounded-xl bg-slate-50 ring-1 ring-slate-100 px-3 py-2">
                            <p className="text-lg font-black text-slate-900 tabular-nums leading-none">{totSolicitado}</p>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-1 flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-amber-500" />Solicitado</p>
                        </div>
                        <div className="rounded-xl bg-slate-50 ring-1 ring-slate-100 px-3 py-2">
                            <p className="text-lg font-black text-slate-900 tabular-nums leading-none">{totUtilizado}</p>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-1 flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Utilizado</p>
                        </div>
                    </div>
                    <button
                        onClick={() => setPackingOpen(o => !o)}
                        className="mt-2 w-full flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold text-indigo-600 hover:bg-indigo-50 transition"
                    >
                        {packingOpen ? 'Ocultar detalle' : 'Ver detalle'}
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${packingOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {packingOpen && (
                        <ul className="mt-1 max-h-[360px] overflow-y-auto custom-scrollbar divide-y divide-slate-100">
                            {packingList.map((item, i) => {
                                const completo = item.solicitado > 0 && item.utilizado >= item.solicitado;
                                return (
                                    <li key={i} className="flex items-center gap-3 py-2">
                                        <div className="min-w-0 flex-1">
                                            <p className="text-[13px] font-semibold text-slate-800 truncate">{item.modelo}</p>
                                            <p className="text-[10px] text-slate-400 uppercase tracking-wide truncate">{item.familia}</p>
                                        </div>
                                        <span className={`shrink-0 tabular-nums rounded-lg px-2 py-1 text-xs font-black ${completo ? 'bg-white ring-1 ring-slate-200 text-emerald-700' : item.utilizado === 0 ? 'bg-slate-100 text-slate-500' : 'bg-white ring-1 ring-slate-200 text-amber-700'}`}>
                                            {item.utilizado}/{item.solicitado}
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </Card>
            )}

            {/* VIÁTICOS */}
            {viaticos.length > 0 && (
                <Card
                    title="Viáticos"
                    icon={Banknote}
                    right={<span className="text-sm font-black text-emerald-700 tabular-nums">${totalViaticos.toLocaleString('es-CL')}</span>}
                >
                    <button
                        onClick={() => setViaticoOpen(o => !o)}
                        className="w-full flex items-center justify-between text-xs font-semibold text-slate-500 hover:text-slate-800"
                    >
                        {viaticos.length} {viaticos.length === 1 ? 'asignación' : 'asignaciones'}
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${viaticoOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {viaticoOpen && (
                        <ul className="mt-2 divide-y divide-slate-100">
                            {viaticos.map((m: any) => {
                                const match = m.mensaje?.match(/Viático de \$(\d+) asignado\. Comentario: (.*)/);
                                if (!match) return null;
                                return (
                                    <li key={m.id} className="flex items-start justify-between gap-2 py-2">
                                        <p className="text-xs text-slate-500 italic flex-1 min-w-0 truncate">“{match[2]}”</p>
                                        <span className="text-sm font-black text-emerald-700 tabular-nums shrink-0">${parseInt(match[1], 10).toLocaleString('es-CL')}</span>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </Card>
            )}

            {/* SUCURSAL */}
            {ticket.restaurantes && (
                <Card title="Sucursal" icon={Store}>
                    <p className="text-[15px] font-black text-slate-900 leading-tight">
                        {ticket.restaurantes.nombre_restaurante}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                        {[ticket.restaurantes.sigla, ticket.restaurantes.razon_social].filter(Boolean).join(' · ')}
                    </p>
                    <div className="mt-3 flex items-start gap-2 text-sm text-slate-700">
                        <MapPin className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                        <span className="font-medium">{ticket.restaurantes.direccion || 'Dirección no especificada'}</span>
                    </div>
                    {ticket.restaurantes.direccion && (
                        <a
                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${ticket.restaurantes.direccion} ${ticket.restaurantes.region ?? ''}`)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-indigo-50 text-indigo-700 py-2.5 text-sm font-bold hover:bg-indigo-100 transition"
                        >
                            <Navigation className="w-4 h-4" /> Cómo llegar
                        </a>
                    )}
                </Card>
            )}

            {/* TICKETS ADICIONALES */}
            {childTickets.length > 0 && (
                <Card title="Tickets adicionales" icon={Layers} right={<span className="text-[11px] font-bold text-slate-400">{childTickets.length}</span>}>
                    <button
                        onClick={() => setChildrenOpen(!childrenOpen)}
                        className="w-full flex items-center justify-between text-xs font-semibold text-slate-500 hover:text-slate-800"
                    >
                        {childrenOpen ? 'Ocultar' : 'Ver tickets derivados'}
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${childrenOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {childrenOpen && (
                        <div className="mt-2 space-y-2">
                            {childTickets.map((child: any) => {
                                const cStatus = statuses.find(s => s.id === child.estado) || statuses[0];
                                const CIcon = cStatus.icon;
                                return (
                                    <div key={child.id} className="group rounded-xl ring-1 ring-slate-200 p-3 hover:ring-indigo-300 transition">
                                        <div className="flex items-center justify-between gap-2 mb-1">
                                            <Link href={`/dashboard/ticket/${child.id}`} className="font-mono text-xs font-black text-indigo-700 hover:underline">
                                                NC-{child.numero_ticket}
                                            </Link>
                                            <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${cStatus.color}`}>
                                                <CIcon className="w-3 h-3" /> {cStatus.label}
                                            </span>
                                        </div>
                                        <Link href={`/dashboard/ticket/${child.id}`} className="block text-sm font-semibold text-slate-800 line-clamp-2 leading-snug hover:text-indigo-700">
                                            {child.titulo}
                                        </Link>

                                        {editingChildId === child.id ? (
                                            <div className="mt-2 flex flex-col gap-2">
                                                <textarea
                                                    value={editingDescription}
                                                    onChange={e => setEditingDescription(e.target.value)}
                                                    className="w-full text-xs p-2.5 rounded-lg ring-1 ring-indigo-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 min-h-[80px] text-slate-600"
                                                    placeholder="Modifica la descripción del ticket..."
                                                />
                                                <div className="flex gap-2 justify-end">
                                                    <button onClick={cancelEditing} disabled={isSavingDesc} className="px-3 py-1.5 text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg">Cancelar</button>
                                                    <button onClick={(e) => saveEditing(child.id, e)} disabled={isSavingDesc} className="px-3 py-1.5 text-[11px] font-bold bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg">
                                                        {isSavingDesc ? 'Guardando…' : 'Guardar'}
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="mt-1.5 flex items-start gap-2">
                                                <p className="flex-1 text-xs text-slate-500 whitespace-pre-wrap line-clamp-3">{child.descripcion}</p>
                                                {isAgent && !isTerminal && (
                                                    <button
                                                        onClick={(e) => startEditing(child, e)}
                                                        className="shrink-0 p-1.5 text-indigo-500 hover:bg-indigo-50 rounded-md transition sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                                                        title="Corregir descripción"
                                                    >
                                                        <Pencil className="w-3.5 h-3.5" />
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                        {child.descripcion_editada === true && (
                                            <p className="mt-1 italic text-[10px] text-slate-400">Corregido por técnico</p>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </Card>
            )}

            <PendingReasonModal
                isOpen={showPendingModal}
                onClose={() => setShowPendingModal(false)}
                onConfirm={async (motivo) => {
                    setIsUpdating(true);
                    const result = await setPendingWithReasonAction(ticket.id, motivo);
                    setIsUpdating(false);
                    if (result.error) throw new Error(result.error);
                }}
            />

            {showMaterialModal && (isAgent || isAdmin) && (
                <AssignMaterialModal 
                    ticketId={ticket.id} 
                    onClose={() => setShowMaterialModal(false)} 
                />
            )}

            {showChildTicketModal && isAgent && (
                <AddChildTicketModal
                    ticketPadreId={ticket.id}
                    clienteId={(ticket.profiles as any)?.cliente_id ?? null}
                    onClose={() => setShowChildTicketModal(false)}
                />
            )}

            {isAdmin && (
                <AsignarViaticoModal
                    isOpen={showViaticoModal}
                    onClose={() => setShowViaticoModal(false)}
                    ticket={ticket}
                />
            )}

            {/* CUSTOM AGENT CONFIRMATION MODAL */}
            {agentToConfirm && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    {/* Backdrop */}
                    <div 
                        className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity animate-in fade-in" 
                        onClick={() => !isUpdating && setAgentToConfirm(null)}
                    />
                    
                    {/* Modal Card */}
                    <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                        <div className="p-6">
                            <div className="w-12 h-12 rounded-full bg-indigo-100 flex items-center justify-center mb-4 text-indigo-600">
                                <UserPlus className="w-6 h-6" />
                            </div>
                            <h3 className="text-lg font-black text-slate-800 mb-2 tracking-tight">
                                Confirmar Asignación
                            </h3>
                            <p className="text-sm text-slate-500 font-medium">
                                ¿Estás seguro de que deseas asignar este ticket al agente <strong className="text-slate-800">{agentToConfirm.full_name}</strong>?
                            </p>
                        </div>
                        
                        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
                            <button
                                onClick={() => setAgentToConfirm(null)}
                                disabled={isUpdating}
                                className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-bold hover:bg-white transition-colors disabled:opacity-50"
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={confirmAgentAssignment}
                                disabled={isUpdating}
                                className="px-6 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 transition-all shadow-md disabled:opacity-50 flex items-center gap-2"
                            >
                                {isUpdating ? (
                                    <>
                                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        <span>Asignando...</span>
                                    </>
                                ) : (
                                    <span>Asignar</span>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
function Card({ title, icon: Icon, right, children }: { title: string; icon: any; right?: React.ReactNode; children: React.ReactNode }) {
    return (
        <section className="rounded-2xl bg-white ring-1 ring-slate-200 shadow-sm p-4">
            <header className="flex items-center gap-2 mb-3">
                <span className="h-7 w-7 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center"><Icon className="w-3.5 h-3.5" /></span>
                <h3 className="text-sm font-black text-slate-900 flex-1">{title}</h3>
                {right}
            </header>
            {children}
        </section>
    );
}
