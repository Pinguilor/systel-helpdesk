'use client';

import { useEffect, useMemo, useState } from 'react';
import { MessageSquare, PackageCheck, LayoutList, ClipboardPen } from 'lucide-react';
import TicketHero from './TicketHero';
import TicketTimeline from './TicketTimeline';
import TicketSidebar from './TicketSidebar';
import { getMaterialEventKind } from './materialEvents';
import { isTerminalEstado } from './ticketMeta';
import { SolicitarMaterialesModal } from './SolicitarMaterialesModal';

type Tab = 'conversacion' | 'solicitudes' | 'info';

interface Props {
    ticket: any;
    parentTicket: any;
    messages: any[];
    currentUserId: string;
    isAgent: boolean;
    isAdmin: boolean;
    userRole: string;
    isStaff: boolean;
    agents: any[];
    ayudantesInfo: { id: string; full_name: string }[];
    inventarioCentral: any[];
    packingList: any[];
    inventarioTicket: any[];
    childTickets: any[];
    solicitudes: any[];
    devoluciones: any[];
}

export default function TicketWorkspace(props: Props) {
    const { ticket, messages, isStaff } = props;

    // Los eventos de materiales / aprobaciones / viáticos van al apartado
    // "Solicitudes" y no ensucian la conversación.
    const { chatMessages, materialMessages } = useMemo(() => {
        const chat: any[] = [];
        const mat: any[] = [];
        for (const m of messages) (getMaterialEventKind(m) ? mat : chat).push(m);
        return { chatMessages: chat, materialMessages: mat };
    }, [messages]);

    const [tab, setTab] = useState<Tab>('conversacion');
    useEffect(() => {
        const t = new URLSearchParams(window.location.search).get('tab');
        if (t === 'solicitudes' && isStaff) setTab('solicitudes');
        if (t === 'info') setTab('info');
    }, [isStaff]);

    // 'info' solo existe en móvil: en escritorio el panel está siempre a la derecha.
    useEffect(() => {
        const mq = window.matchMedia('(min-width: 1024px)');
        const onChange = () => { if (mq.matches) setTab(t => (t === 'info' ? 'conversacion' : t)); };
        onChange();
        mq.addEventListener('change', onChange);
        return () => mq.removeEventListener('change', onChange);
    }, []);

    const pendientes = props.solicitudes.filter(s => s.estado === 'pendiente').length
        + props.devoluciones.filter(d => d.estado === 'pendiente').length;
    const totalSolicitudes = props.solicitudes.length + props.devoluciones.length
        + materialMessages.filter(m => ['material_reservado', 'viatico'].includes(getMaterialEventKind(m) || '')).length;
    const [showSolicitar, setShowSolicitar] = useState(false);
    const puedePedir = props.isAgent && ticket.agente_asignado_id === props.currentUserId && !isTerminalEstado(ticket.estado);
    const pendientesTecnico = props.solicitudes.filter(s => s.estado === 'pendiente').length;
    const chatCount =chatMessages.filter(m => !m.es_sistema).length;

    const tabs: { id: Tab; label: string; icon: any; count?: number; badge?: number; mobileOnly?: boolean }[] = [
        { id: 'conversacion', label: 'Chat', icon: MessageSquare, count: chatCount },
        ...(isStaff ? [{ id: 'solicitudes' as Tab, label: 'Solicitudes', icon: PackageCheck, count: totalSolicitudes, badge: pendientes }] : []),
        { id: 'info', label: 'Info', icon: LayoutList, mobileOnly: true },
    ];

    const sidebar = (
        <TicketSidebar
            ticket={ticket}
            isAgent={props.isAgent}
            isAdmin={props.isAdmin}
            userRole={props.userRole}
            currentUserId={props.currentUserId}
            agents={props.agents}
            ayudantesInfo={props.ayudantesInfo}
            inventarioCentral={props.inventarioCentral}
            packingList={props.packingList}
            inventarioTicket={props.inventarioTicket}
            childTickets={props.childTickets}
        />
    );

    return (
        <div className="space-y-4 sm:space-y-5">
            <TicketHero
                ticket={ticket}
                parentTicket={props.parentTicket}
                messages={messages}
                currentUserId={props.currentUserId}
                isAgent={props.isAgent}
                isAdmin={props.isAdmin}
                agents={props.agents}
                inventarioTicket={props.inventarioTicket}
                ayudantesNombres={props.ayudantesInfo.map(a => a.full_name)}
            />

            {/* Pestañas: en escritorio solo si hay más de una (staff); en móvil siempre (incluye Info) */}
            <div className={`${isStaff ? '' : 'lg:hidden'}`}>
                <div role="tablist" className="flex gap-1 p-1 rounded-2xl bg-white ring-1 ring-slate-200 shadow-sm lg:inline-flex">
                    {tabs.map(t => {
                        const active = tab === t.id;
                        const Icon = t.icon;
                        return (
                            <button
                                key={t.id}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => setTab(t.id)}
                                className={`relative flex-1 lg:flex-none items-center justify-center gap-2 px-3 sm:px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${t.mobileOnly ? 'flex lg:hidden' : 'flex'} ${active ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'}`}
                            >
                                <Icon className="w-4 h-4" />
                                {t.label}
                                {t.count !== undefined && (
                                    <span className={`tabular-nums text-[10px] font-black rounded-full px-1.5 py-0.5 ${active ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'}`}>{t.count}</span>
                                )}
                                {!!t.badge && (
                                    <span className="absolute -top-1.5 -right-1 h-5 min-w-[20px] px-1 rounded-full bg-amber-500 text-white text-[10px] font-black flex items-center justify-center ring-2 ring-white" title={`${t.badge} pendiente(s) de aprobación`}>
                                        {t.badge}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>
            </div>

            <div className="flex flex-col lg:flex-row gap-5 lg:gap-6 lg:items-start">
                <div className="flex-1 min-w-0">
                    {tab === 'info' ? (
                        <div className="lg:hidden">{sidebar}</div>
                    ) : (
                        <TicketTimeline
                            ticket={ticket}
                            chatMessages={chatMessages}
                            materialMessages={materialMessages}
                            currentUserId={props.currentUserId}
                            isAgent={props.isAgent}
                            isAdmin={props.isAdmin}
                            inventarioTicket={props.inventarioTicket}
                            ayudantesNombres={props.ayudantesInfo.map(a => a.full_name)}
                            isStaff={isStaff}
                            solicitudes={props.solicitudes}
                            devoluciones={props.devoluciones}
                            activeTab={tab}
                        />
                    )}
                </div>
                <aside className="hidden lg:block w-[340px] shrink-0 lg:sticky lg:top-28">
                    {sidebar}
                </aside>
            </div>

            {/* Botón flotante tipo WhatsApp: pedir materiales (técnico asignado, ticket abierto).
                Fijo en pantalla, te sigue por todo el ticket. En móvil, dentro del chat,
                sube un poco para no tapar el cuadro de texto. */}
            {puedePedir && (
                <button
                    type="button"
                    onClick={() => setShowSolicitar(true)}
                    aria-label="Pedir materiales a bodega"
                    className={`group fixed z-40 right-4 sm:right-6 ${tab === 'conversacion' ? 'bottom-[10.5rem]' : 'bottom-5'} lg:bottom-8 flex items-center gap-2 rounded-full bg-indigo-600 text-white shadow-xl shadow-indigo-600/30 h-14 pl-4 pr-4 lg:pr-5 hover:bg-indigo-700 active:scale-95 transition-all animate-[fab-in_.4s_ease-out]`}
                >
                    <ClipboardPen className="w-6 h-6 shrink-0" />
                    <span className="hidden lg:inline text-sm font-bold whitespace-nowrap">Pedir materiales</span>
                    {pendientesTecnico > 0 && (
                        <span
                            className="absolute -top-1 -right-1 h-5 min-w-[20px] px-1 rounded-full bg-amber-500 text-white text-[10px] font-black flex items-center justify-center ring-2 ring-white"
                            title={`${pendientesTecnico} solicitud(es) esperando a bodega`}
                        >
                            {pendientesTecnico}
                        </span>
                    )}
                </button>
            )}
            <style>{`@keyframes fab-in{from{opacity:0;transform:translateY(16px) scale(.8)}to{opacity:1;transform:none}}`}</style>
            {showSolicitar && <SolicitarMaterialesModal ticketId={ticket.id} onClose={() => setShowSolicitar(false)} />}
        </div>
    );
}
