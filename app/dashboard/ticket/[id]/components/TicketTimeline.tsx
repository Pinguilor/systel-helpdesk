'use client';

import { useState, useRef, useEffect, Fragment } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { addTicketMessageAction, approveResolutionAction, rejectResolutionAction, scheduleVisitAction } from '../actions';
import {
    Paperclip, CheckCircle2, XCircle, Star, MessageSquare,
    Calendar, Link2, ClipboardPen, Lock, Clock, Plus, Send, Type, Globe, X, Ban, ArrowUpDown, UserPlus, Flag, RefreshCw, Undo2,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { SolicitarMaterialesModal } from './SolicitarMaterialesModal';
import TicketSolicitudesPanel from './TicketSolicitudesPanel';
import { fmtFechaCorta } from './ticketMeta';
import { Adjuntos } from './Adjuntos';
import 'react-quill-new/dist/quill.snow.css';
import imageCompression from 'browser-image-compression';


const ReactQuill = dynamic(() => import('react-quill-new'), {
    ssr: false,
    loading: () => <div className="h-12 w-full bg-slate-50 rounded-xl animate-pulse" />
});

const hora = (d: string) => new Date(d).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });

const etiquetaDia = (d: string) => {
    const fecha = new Date(d);
    const hoy = new Date();
    const ayer = new Date(); ayer.setDate(hoy.getDate() - 1);
    if (fecha.toDateString() === hoy.toDateString()) return 'Hoy';
    if (fecha.toDateString() === ayer.toDateString()) return 'Ayer';
    return fecha.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
};

const stripHtml = (s: string) => s.replace(/(<([^>]+)>)/gi, '').trim();

type Tab = 'conversacion' | 'solicitudes' | 'info';

interface Props {
    ticket: any;
    chatMessages: any[];
    materialMessages: any[];
    currentUserId: string;
    isAgent?: boolean;
    isAdmin?: boolean;
    inventarioTicket?: any[];
    ayudantesNombres?: string[];
    isStaff?: boolean;
    solicitudes?: any[];
    devoluciones?: any[];
    activeTab: Tab;
}

export default function TicketTimeline({
    ticket, chatMessages, materialMessages, currentUserId, isAgent, isAdmin, inventarioTicket = [], ayudantesNombres = [],
    isStaff = false, solicitudes = [], devoluciones = [], activeTab,
}: Props) {
    const router = useRouter();
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const quillEditorRef = useRef<HTMLDivElement>(null);

    const [newMessage, setNewMessage] = useState('');
    const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [composerError, setComposerError] = useState<string | null>(null);
    const [isInternalNote, setIsInternalNote] = useState(false);
    const [showFormat, setShowFormat] = useState(false);
    const [plusOpen, setPlusOpen] = useState(false);
    const [showVisitPopover, setShowVisitPopover] = useState(false);
    const [visitDate, setVisitDate] = useState('');
    const [showSolicitarModal, setShowSolicitarModal] = useState(false);

    // Historial: filtro y orden (el orden se recuerda en este navegador)
    type Filtro = 'todo' | 'mensajes' | 'internos' | 'actividad';
    const [filtro, setFiltro] = useState<Filtro>('todo');
    const [orden, setOrden] = useState<'antiguos' | 'recientes'>('antiguos');
    useEffect(() => {
        const o = localStorage.getItem('ticket-historial-orden');
        if (o === 'recientes' || o === 'antiguos') setOrden(o);
    }, []);
    const toggleOrden = () => setOrden(o => {
        const n = o === 'antiguos' ? 'recientes' : 'antiguos';
        localStorage.setItem('ticket-historial-orden', n);
        return n;
    });
    const esActividad = (m: any) => m.es_sistema || !!m.tipo_evento || /^TICKET PENDIENTE:/i.test(m.mensaje || '');
    const tipoDe = (m: any): Filtro => esActividad(m) ? 'actividad' : m.es_interno ? 'internos' : 'mensajes';
    const filtros: { id: Filtro; label: string; count: number }[] = [
        { id: 'todo', label: 'Todo', count: chatMessages.length },
        { id: 'mensajes', label: 'Mensajes', count: chatMessages.filter(m => tipoDe(m) === 'mensajes').length },
        ...(isAgent || isAdmin ? [{ id: 'internos' as Filtro, label: 'Notas internas', count: chatMessages.filter(m => tipoDe(m) === 'internos').length }] : []),
        { id: 'actividad', label: 'Actividad', count: chatMessages.filter(m => tipoDe(m) === 'actividad').length },
    ];
    const filtrados = filtro === 'todo' ? chatMessages : chatMessages.filter(m => tipoDe(m) === filtro);
    const visibles = orden === 'recientes' ? [...filtrados].reverse() : filtrados;

    const isTicketCerrado = ['cerrado', 'resuelto', 'anulado'].includes(ticket.estado);
    const isTecnicoAsignado = isAgent && ticket.agente_asignado_id === currentUserId;
    const canInternal = !!(isAgent || isAdmin);

    // Resolución (cliente)
    const [showRejectModal, setShowRejectModal] = useState(false);
    const [showApproveModal, setShowApproveModal] = useState(false);
    const [rejectReason, setRejectReason] = useState('');
    const [rating, setRating] = useState(0);
    const [feedback, setFeedback] = useState('');
    const [resolutionError, setResolutionError] = useState<string | null>(null);

    // Quill: la clase ql-blank no se quita sola en modo controlado.
    useEffect(() => {
        const editor = quillEditorRef.current?.querySelector<HTMLElement>('.ql-editor');
        if (!editor) return;
        editor.classList.toggle('ql-blank', stripHtml(newMessage) === '');
    }, [newMessage]);

    // Al llegar un mensaje nuevo (no en la carga inicial) bajar al final del chat.
    const prevCount = useRef(chatMessages.length);
    useEffect(() => {
        if (chatMessages.length > prevCount.current && orden === 'antiguos') {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
        }
        prevCount.current = chatMessages.length;
    }, [chatMessages.length]);

    const canSend =(stripHtml(newMessage) !== '' || selectedFiles.length > 0) && !isSubmitting;

    const handleSendMessage = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!canSend) return;
        setIsSubmitting(true);
        setComposerError(null);
        try {
            const formData = new FormData();
            formData.append('ticketId', ticket.id);
            formData.append('message', newMessage);
            formData.append('esInterno', isInternalNote ? 'true' : 'false');
            selectedFiles.forEach(file => formData.append('adjuntos', file));
            const result = await addTicketMessageAction(formData);
            if (result.error) {
                setComposerError(result.error);
            } else {
                setNewMessage('');
                setSelectedFiles([]);
                setIsInternalNote(false);
            }
        } catch (error) {
            console.error('Failed to send message:', error);
            setComposerError('Error inesperado al enviar el mensaje.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleScheduleVisit = async () => {
        if (!visitDate) return;
        setIsSubmitting(true);
        setShowVisitPopover(false);
        setComposerError(null);
        try {
            const noteContent = stripHtml(newMessage) ? newMessage : '';
            const result = await scheduleVisitAction(ticket.id, visitDate, noteContent);
            if (result.error) setComposerError(result.error);
            else {
                setNewMessage('');
                setVisitDate('');
                router.refresh();
            }
        } catch (error) {
            console.error('Failed to schedule visit:', error);
            setComposerError('Error inesperado al programar la visita.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleApprove = async () => {
        if (rating === 0) { setResolutionError('Selecciona una calificación de 1 a 5 estrellas.'); return; }
        setIsSubmitting(true);
        const res = await approveResolutionAction(ticket.id, rating, feedback);
        setIsSubmitting(false);
        if (res.error) setResolutionError(res.error);
        else { setShowApproveModal(false); router.refresh(); }
    };

    const handleReject = async () => {
        if (!rejectReason.trim()) { setResolutionError('Detalla el motivo del rechazo.'); return; }
        setIsSubmitting(true);
        const res = await rejectResolutionAction(ticket.id, rejectReason);
        setIsSubmitting(false);
        if (res.error) setResolutionError(res.error);
        else { setShowRejectModal(false); setRejectReason(''); router.refresh(); }
    };

    const onFilesPicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files) return;
        const files = Array.from(e.target.files);
        const processed = await Promise.all(files.map(async (file) => {
            if (!file.type.startsWith('image/')) return file;
            try {
                return await imageCompression(file, { maxSizeMB: 0.8, maxWidthOrHeight: 1920, useWebWorker: true });
            } catch (error) {
                console.error('Error compressing image', error);
                return file;
            }
        }));
        setSelectedFiles(prev => [...prev, ...processed]);
        e.target.value = '';
    };

    // ─── Apartado Solicitudes ────────────────────────────────────────────
    if (activeTab === 'solicitudes' && isStaff) {
        return (
            <div className="rounded-3xl bg-white ring-1 ring-slate-200 shadow-sm overflow-hidden">
                <TicketSolicitudesPanel
                    solicitudes={solicitudes}
                    devoluciones={devoluciones}
                    eventMessages={materialMessages}
                    canSolicitar={!!isTecnicoAsignado && !isTicketCerrado}
                    onSolicitar={() => setShowSolicitarModal(true)}
                />
                {showSolicitarModal && <SolicitarMaterialesModal ticketId={ticket.id} onClose={() => setShowSolicitarModal(false)} />}
            </div>
        );
    }

    if (activeTab !== 'conversacion') return null;

    // ─── Conversación ────────────────────────────────────────────────────
    let lastDay = '';

    return (
        <div className="rounded-3xl bg-white ring-1 ring-slate-200 shadow-sm">

            {/* Historial */}
            <div className="px-3 sm:px-6 pt-4 pb-5">
                <div className="flex items-center justify-between gap-2 flex-wrap mb-4">
                    <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-1 px-1">
                        {filtros.filter(f => f.id === 'todo' || f.count > 0).map(f => (
                            <button
                                key={f.id}
                                type="button"
                                onClick={() => setFiltro(f.id)}
                                className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${filtro === f.id ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200' : 'text-slate-500 hover:bg-slate-100'}`}
                            >
                                {f.label}
                                <span className={`tabular-nums text-[10px] rounded-full px-1.5 ${filtro === f.id ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'}`}>{f.count}</span>
                            </button>
                        ))}
                    </div>
                    <button
                        type="button"
                        onClick={toggleOrden}
                        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-slate-500 hover:bg-slate-100 transition"
                        title="Cambiar orden"
                    >
                        <ArrowUpDown className="w-3.5 h-3.5" />
                        {orden === 'recientes' ? 'Más recientes primero' : 'Más antiguos primero'}
                    </button>
                </div>

                {visibles.length === 0 ? (
                    <div className="text-center py-10">
                        <div className="mx-auto h-14 w-14 rounded-2xl bg-indigo-50 text-indigo-400 flex items-center justify-center mb-3">
                            <MessageSquare className="w-7 h-7" />
                        </div>
                        <p className="text-sm font-bold text-slate-700">{chatMessages.length === 0 ? 'Aún no hay mensajes' : 'Nada con este filtro'}</p>
                        {chatMessages.length === 0 && (
                            <p className="text-xs text-slate-400 mt-1">{isTicketCerrado ? 'Este ticket se cerró sin conversación.' : 'Escribe abajo para iniciar la conversación.'}</p>
                        )}
                    </div>
                ) : (
                    <ol className="relative">
                        <span aria-hidden className="absolute left-[17px] top-2 bottom-2 w-px bg-slate-200" />
                        {visibles.map((msg) => {
                            const dia = etiquetaDia(msg.creado_en);
                            const showDay = dia !== lastDay;
                            lastDay = dia;
                            return (
                                <Fragment key={msg.id}>
                                    {showDay && (
                                        <li className="relative pb-3">
                                            <span className="relative inline-flex items-center rounded-full bg-white ring-1 ring-slate-200 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 first-letter:uppercase">
                                                {dia}
                                            </span>
                                        </li>
                                    )}
                                    <FeedItem msg={msg} ticket={ticket} isMe={msg.sender_id === currentUserId} />
                                </Fragment>
                            );
                        })}
                    </ol>
                )}

                <div ref={messagesEndRef} />
            </div>

            {/* Aprobar solución (solicitante) */}
            {ticket.estado === 'resuelto' && currentUserId === ticket.creado_por && (
                <div className="mx-3 sm:mx-6 mb-4 rounded-2xl bg-emerald-50 ring-1 ring-emerald-200 p-4 sm:p-5">
                    <p className="text-base font-black text-slate-900">¿Quedó resuelto tu problema?</p>
                    <p className="text-sm text-slate-600 mt-0.5 mb-3">Revisa la solución propuesta y confírmala.</p>
                    <div className="grid grid-cols-2 sm:flex gap-2">
                        <button onClick={() => { setResolutionError(null); setShowApproveModal(true); }} className="px-5 py-3 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700">Aceptar solución</button>
                        <button onClick={() => { setResolutionError(null); setShowRejectModal(true); }} className="px-5 py-3 bg-white text-slate-700 font-bold ring-1 ring-slate-300 rounded-xl hover:bg-slate-50">Rechazar</button>
                    </div>
                </div>
            )}

            {/* Editor / estado cerrado */}
            {isTicketCerrado ? (
                <div className="p-3 sm:p-5 border-t border-slate-100 rounded-b-3xl bg-slate-50/60 space-y-3">
                    {ticket.estado === 'anulado' ? (
                        <div className="flex items-center gap-3 rounded-2xl bg-rose-50 ring-1 ring-rose-200 px-4 py-3 text-sm font-semibold text-rose-700">
                            <Ban className="w-5 h-5 shrink-0" /> Este ticket fue anulado y ya no admite respuestas.
                        </div>
                    ) : (
                        <p className="text-center text-xs font-semibold text-slate-400">Este ticket está cerrado y ya no admite respuestas. El acta está arriba, en la cabecera.</p>
                    )}
                </div>
            ) : (
                <form
                    onSubmit={handleSendMessage}
                    className="sticky bottom-0 z-20 rounded-b-3xl border-t border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85 p-2.5 sm:p-4 pb-[max(0.625rem,env(safe-area-inset-bottom))]"
                >
                    {canInternal && (
                        <div className="flex items-center gap-1 mb-2">
                            <button
                                type="button"
                                onClick={() => setIsInternalNote(false)}
                                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${!isInternalNote ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200' : 'text-slate-500 hover:bg-slate-100'}`}
                            >
                                <Globe className="w-3.5 h-3.5" /> Visible al cliente
                            </button>
                            <button
                                type="button"
                                onClick={() => setIsInternalNote(true)}
                                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${isInternalNote ? 'bg-amber-500 text-white' : 'text-slate-500 hover:bg-slate-100'}`}
                            >
                                <Lock className="w-3.5 h-3.5" /> Nota interna
                            </button>
                        </div>
                    )}

                    {selectedFiles.length > 0 && (
                        <div className="flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none]">
                            {selectedFiles.map((f, i) => (
                                <span key={i} className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 ring-1 ring-indigo-100 pl-2.5 pr-1 py-1 text-xs font-semibold text-indigo-800">
                                    <Paperclip className="w-3 h-3" />
                                    <span className="truncate max-w-[140px]">{f.name}</span>
                                    <button type="button" onClick={() => setSelectedFiles(p => p.filter((_, idx) => idx !== i))} className="p-0.5 rounded-md hover:bg-indigo-100" aria-label="Quitar">
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                </span>
                            ))}
                        </div>
                    )}

                    <div className={`flex items-end gap-1.5 sm:gap-2 rounded-2xl ring-1 transition ${isInternalNote ? 'ring-amber-300 bg-amber-50/60' : 'ring-slate-200 bg-slate-50 focus-within:ring-2 focus-within:ring-indigo-200 focus-within:bg-white'}`}>
                        {/* Más acciones */}
                        <div className="relative shrink-0 p-1">
                            <button
                                type="button"
                                onClick={() => setPlusOpen(o => !o)}
                                className={`h-10 w-10 rounded-xl flex items-center justify-center transition ${plusOpen ? 'bg-indigo-600 text-white rotate-45' : 'text-slate-500 hover:bg-white hover:text-slate-900'}`}
                                aria-label="Más acciones"
                            >
                                <Plus className="w-5 h-5" />
                            </button>
                            {plusOpen && (
                                <>
                                    <div className="fixed inset-0 z-30" onClick={() => setPlusOpen(false)} />
                                    <div className="absolute left-0 bottom-full mb-2 z-40 w-64 rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200 p-1.5">
                                        <MenuItem icon={Paperclip} label="Adjuntar archivo" hint="Fotos, PDF, Excel" onClick={() => { setPlusOpen(false); fileInputRef.current?.click(); }} />
                                        {isTecnicoAsignado && (
                                            <MenuItem icon={ClipboardPen} label="Solicitar materiales" hint="Pedido a bodega" tone="indigo" onClick={() => { setPlusOpen(false); setShowSolicitarModal(true); }} />
                                        )}
                                        {isAgent && ticket.estado !== 'resuelto' && (
                                            <MenuItem icon={Calendar} label="Programar visita" hint="Envía tu mensaje con fecha" tone="purple" onClick={() => { setPlusOpen(false); setShowVisitPopover(true); }} />
                                        )}
                                        <MenuItem icon={Type} label={showFormat ? 'Ocultar formato' : 'Mostrar formato'} hint="Negrita, listas, enlaces" onClick={() => { setPlusOpen(false); setShowFormat(s => !s); }} />
                                    </div>
                                </>
                            )}
                        </div>

                        <div
                            ref={quillEditorRef}
                            className={`min-w-0 flex-1 py-1 ${showFormat ? '' : '[&_.ql-toolbar]:!hidden'} [&_.ql-container]:!border-0 [&_.ql-toolbar]:!border-0 [&_.ql-toolbar]:!px-0 [&_.ql-editor]:!px-1 [&_.ql-editor]:!py-2.5 [&_.ql-editor]:min-h-[44px] [&_.ql-editor]:max-h-[180px] [&_.ql-editor]:overflow-y-auto [&_.ql-editor]:text-[15px] [&_.ql-editor.ql-blank::before]:!left-1 [&_.ql-editor.ql-blank::before]:!not-italic [&_.ql-editor.ql-blank::before]:!text-slate-400`}
                        >
                            <ReactQuill
                                theme="snow"
                                value={newMessage}
                                onChange={setNewMessage}
                                placeholder={isInternalNote ? 'Nota interna, solo la ve el equipo Systel…' : 'Escribe un mensaje…'}
                            />
                        </div>

                        <div className="relative shrink-0 p-1">
                            <button
                                type="submit"
                                disabled={!canSend}
                                className={`h-10 sm:w-auto sm:px-4 w-10 rounded-xl flex items-center justify-center gap-2 text-sm font-black text-white shadow transition disabled:opacity-30 disabled:shadow-none active:scale-95 ${isInternalNote ? 'bg-amber-500 hover:bg-amber-600' : 'bg-indigo-600 hover:bg-indigo-700'}`}
                                aria-label="Enviar"
                            >
                                {isSubmitting ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Send className="w-4 h-4" />}
                                <span className="hidden sm:inline">Enviar</span>
                            </button>

                            {showVisitPopover && (
                                <>
                                    <div className="fixed inset-0 z-30" onClick={() => setShowVisitPopover(false)} />
                                    <div className="absolute right-0 bottom-full mb-2 w-72 rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200 p-4 z-40">
                                        <p className="text-sm font-black text-slate-900 mb-1">Programar visita</p>
                                        <p className="text-xs text-slate-500 mb-3">Lo que escribiste se enviará como nota de la visita.</p>
                                        <input type="date" required value={visitDate} onChange={e => setVisitDate(e.target.value)} className="w-full text-sm font-medium ring-1 ring-slate-300 rounded-xl py-2.5 px-3 mb-3 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                                        <div className="flex gap-2">
                                            <button type="button" onClick={() => setShowVisitPopover(false)} className="flex-1 py-2.5 text-xs font-bold text-slate-600 rounded-xl hover:bg-slate-100">Cancelar</button>
                                            <button type="button" onClick={handleScheduleVisit} disabled={isSubmitting || !visitDate} className="flex-1 py-2.5 text-xs font-black text-white bg-purple-600 hover:bg-purple-700 rounded-xl disabled:opacity-40">Confirmar</button>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>

                    {composerError && <p className="mt-2 text-xs font-semibold text-rose-600">{composerError}</p>}

                    <input type="file" multiple ref={fileInputRef} onChange={onFilesPicked} className="hidden" accept=".pdf,.jpg,.jpeg,.png,.xlsx,.csv,.docx" />
                </form>
            )}

            {/* Modales */}
            {showApproveModal && (
                <Sheet onClose={() => setShowApproveModal(false)}>
                    <h3 className="text-xl font-black text-slate-900">Califica el servicio</h3>
                    <div className="flex justify-center gap-2 my-6">
                        {[1, 2, 3, 4, 5].map(star => (
                            <button key={star} onClick={() => setRating(star)} className="focus:outline-none active:scale-90 transition">
                                <Star className={`w-10 h-10 transition-colors ${rating >= star ? 'text-amber-400 fill-amber-400' : 'text-slate-200'}`} />
                            </button>
                        ))}
                    </div>
                    <textarea value={feedback} onChange={e => setFeedback(e.target.value)} placeholder="Comentario adicional (opcional)…" className="w-full p-3 ring-1 ring-slate-200 rounded-xl text-sm mb-3 focus:ring-2 focus:ring-indigo-500 outline-none" rows={3} />
                    {resolutionError && <p className="text-xs font-semibold text-rose-600 mb-3">{resolutionError}</p>}
                    <div className="flex gap-2">
                        <button onClick={() => setShowApproveModal(false)} className="flex-1 py-3 text-slate-600 font-bold rounded-xl hover:bg-slate-100">Cancelar</button>
                        <button disabled={isSubmitting || rating === 0} onClick={handleApprove} className="flex-1 py-3 bg-indigo-600 text-white font-black rounded-xl disabled:opacity-40">Guardar</button>
                    </div>
                </Sheet>
            )}

            {showRejectModal && (
                <Sheet onClose={() => setShowRejectModal(false)}>
                    <div className="flex items-center gap-3 mb-4">
                        <XCircle className="w-6 h-6 text-rose-600" />
                        <h3 className="text-xl font-black text-slate-900">Rechazar resolución</h3>
                    </div>
                    <textarea value={rejectReason} onChange={e => setRejectReason(e.target.value)} placeholder="¿Por qué no se ha solucionado?…" className="w-full p-3 ring-1 ring-slate-200 rounded-xl text-sm mb-3 focus:ring-2 focus:ring-rose-500 outline-none" rows={4} />
                    {resolutionError && <p className="text-xs font-semibold text-rose-600 mb-3">{resolutionError}</p>}
                    <div className="flex gap-2">
                        <button onClick={() => setShowRejectModal(false)} className="flex-1 py-3 text-slate-600 font-bold rounded-xl hover:bg-slate-100">Cancelar</button>
                        <button disabled={isSubmitting || !rejectReason.trim()} onClick={handleReject} className="flex-1 py-3 bg-rose-600 text-white font-black rounded-xl disabled:opacity-40">Enviar rechazo</button>
                    </div>
                </Sheet>
            )}

            {showSolicitarModal && <SolicitarMaterialesModal ticketId={ticket.id} onClose={() => setShowSolicitarModal(false)} />}
        </div>
    );
}

// ─── Piezas ──────────────────────────────────────────────────────────────

function MenuItem({ icon: Icon, label, hint, onClick, tone = 'slate' }: { icon: any; label: string; hint?: string; onClick: () => void; tone?: 'slate' | 'indigo' | 'purple' }) {
    const toneCls = tone === 'indigo' ? 'bg-indigo-50 text-indigo-600' : tone === 'purple' ? 'bg-purple-50 text-purple-600' : 'bg-slate-100 text-slate-600';
    return (
        <button type="button" onClick={onClick} className="w-full flex items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-slate-50 transition">
            <span className={`h-9 w-9 rounded-xl flex items-center justify-center ${toneCls}`}><Icon className="w-4 h-4" /></span>
            <span className="min-w-0">
                <span className="block text-sm font-bold text-slate-800">{label}</span>
                {hint && <span className="block text-[11px] text-slate-400">{hint}</span>}
            </span>
        </button>
    );
}

function Sheet({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
    return (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4">
            <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
            <div className="relative w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl">
                <div className="mx-auto -mt-2 mb-4 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />
                {children}
            </div>
        </div>
    );
}

const hace = (d: string) => {
    const min = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000));
    if (min < 1) return 'recién';
    if (min < 60) return `hace ${min} min`;
    const h = Math.round(min / 60);
    if (h < 24) return `hace ${h} h`;
    return null;
};

function Hora({ d }: { d: string }) {
    const rel = hace(d);
    return (
        <time dateTime={d} title={new Date(d).toLocaleString('es-CL')} className="text-[11px] text-slate-400 whitespace-nowrap">
            {hora(d)}{rel ? ` · ${rel}` : ''}
        </time>
    );
}

// Ícono de la actividad del sistema según su texto
const iconoActividad = (texto: string) => {
    if (/asign/i.test(texto)) return UserPlus;
    if (/prioridad/i.test(texto)) return Flag;
    if (/cerrado|firmad/i.test(texto)) return CheckCircle2;
    if (/liberado/i.test(texto)) return Undo2;
    return RefreshCw;
};

function Nodo({ className = '', children }: { className?: string; children: React.ReactNode }) {
    return (
        <span className={`absolute left-0 top-0 h-9 w-9 rounded-full flex items-center justify-center ring-4 ring-white ${className}`}>
            {children}
        </span>
    );
}

function FeedItem({ msg, ticket, isMe }: { msg: any; ticket: any; isMe: boolean }) {
    // ── Actividad del sistema: fila compacta sobre la línea ──
    if (msg.es_sistema && !msg.tipo_evento) {
        const texto = stripHtml(msg.mensaje || '');
        const Icon = iconoActividad(texto);
        return (
            <li className="relative pl-12 pb-3 min-h-[28px] flex items-center">
                <span className="absolute left-[8px] top-[3px] h-[20px] w-[20px] rounded-full bg-white ring-1 ring-slate-300 text-slate-500 flex items-center justify-center">
                    <Icon className="w-3 h-3" />
                </span>
                <p className="text-xs text-slate-500 leading-snug">
                    {texto} <span className="text-slate-300">·</span> <Hora d={msg.creado_en} />
                </p>
            </li>
        );
    }

    // ── Eventos especiales ──
    if (msg.tipo_evento === 'anulacion') {
        return (
            <li className="relative pl-12 pb-4">
                <Nodo className="bg-rose-500 text-white"><Ban className="w-4 h-4" /></Nodo>
                <div className="rounded-2xl bg-rose-50 ring-1 ring-rose-200 px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-rose-800">Ticket anulado por {msg.profiles?.full_name || 'Desconocido'}</p>
                        <Hora d={msg.creado_en} />
                    </div>
                    <p className="text-sm text-slate-700 mt-1">{msg.mensaje}</p>
                </div>
            </li>
        );
    }

    if (msg.tipo_evento === 'ticket_hijo') {
        let info = { childId: '', childNum: '' };
        try { info = JSON.parse(msg.mensaje); } catch { /* formato antiguo */ }
        return (
            <li className="relative pl-12 pb-4">
                <Nodo className="bg-violet-100 text-violet-600"><Link2 className="w-4 h-4" /></Nodo>
                <Link href={`/dashboard/ticket/${info.childId}`} className="flex items-center gap-3 rounded-2xl bg-white ring-1 ring-slate-200 px-4 py-3 hover:ring-violet-300 transition">
                    <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-slate-800">Se creó el ticket adicional NC-{info.childNum}</span>
                        <span className="block text-[11px] text-slate-400">{msg.profiles?.full_name || 'Sistema'} · <Hora d={msg.creado_en} /></span>
                    </span>
                    <span className="text-xs font-bold text-violet-600">Abrir →</span>
                </Link>
            </li>
        );
    }

    if (msg.tipo_evento === 'visita_programada') {
        const nota = (msg.mensaje || '').replace(/^Nota del agente:\s*/i, '');
        return (
            <li className="relative pl-12 pb-4">
                <Nodo className="bg-purple-100 text-purple-600"><Calendar className="w-4 h-4" /></Nodo>
                <div className="rounded-2xl bg-white ring-1 ring-purple-200 overflow-hidden">
                    <div className="flex items-center justify-between gap-2 bg-purple-50 px-4 py-2.5">
                        <p className="text-sm font-bold text-purple-800">
                            Visita programada<span className="hidden sm:inline"> · </span><span className="block sm:inline font-semibold">{ticket.fecha_programada ? new Intl.DateTimeFormat('es-CL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(ticket.fecha_programada)) : 'fecha pendiente'}</span>
                        </p>
                        <Hora d={msg.creado_en} />
                    </div>
                    {stripHtml(nota) && <div className="px-4 py-3 prose prose-sm max-w-none text-slate-700" dangerouslySetInnerHTML={{ __html: nota }} />}
                    <p className="px-4 pb-2.5 text-[11px] text-slate-400">Por {msg.profiles?.full_name || 'Técnico'}</p>
                </div>
            </li>
        );
    }

    if (/^TICKET PENDIENTE:/i.test(msg.mensaje || '')) {
        const motivo = msg.mensaje.replace(/^TICKET PENDIENTE:\s*/i, '').trim();
        return (
            <li className="relative pl-12 pb-4">
                <Nodo className="bg-orange-100 text-orange-600"><Clock className="w-4 h-4" /></Nodo>
                <div className="rounded-2xl bg-orange-50 ring-1 ring-orange-200 px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-orange-800">Ticket en pausa</p>
                        <Hora d={msg.creado_en} />
                    </div>
                    <p className="text-sm text-slate-700 mt-1">{motivo}</p>
                    <p className="text-[11px] text-orange-600/70 mt-1">Por {msg.profiles?.full_name || 'Técnico'}</p>
                </div>
            </li>
        );
    }

    // ── Mensaje ──
    const rol = (msg.profiles?.rol || '').toLowerCase();
    const esTecnico = rol === 'tecnico';
    const esStaff = ['tecnico', 'admin', 'coordinador', 'admin_bodega'].includes(rol);
    const interno = !!msg.es_interno;

    const avatarCls = interno
        ? 'bg-amber-100 text-amber-700'
        : isMe ? 'bg-indigo-600 text-white'
            : esStaff ? 'bg-orange-100 text-orange-700'
                : 'bg-sky-100 text-sky-700';
    const cardCls = interno
        ? 'bg-amber-50/70 ring-amber-200'
        : isMe ? 'bg-indigo-50/60 ring-indigo-100' : 'bg-[#f4f6fb] ring-[#e3e8f3]';

    return (
        <li className="relative pl-12 pb-4">
            <Nodo className={`text-sm font-black ${avatarCls}`}>
                {interno ? <Lock className="w-4 h-4" /> : (msg.profiles?.full_name?.charAt(0).toUpperCase() || 'U')}
            </Nodo>
            <article className={`rounded-2xl ring-1 shadow-sm ${cardCls}`}>
                <header className="flex items-center gap-x-2 gap-y-0.5 flex-wrap px-4 pt-3">
                    <span className="text-sm font-bold text-slate-900">{msg.profiles?.full_name || 'Usuario'}</span>
                    {isMe && <span className="rounded-md bg-indigo-50 text-indigo-700 px-1.5 py-px text-[10px] font-bold">Tú</span>}
                    {!isMe && esTecnico && <span className="rounded-md bg-orange-50 text-orange-700 px-1.5 py-px text-[10px] font-bold">Técnico</span>}
                    {!isMe && esStaff && !esTecnico && <span className="rounded-md bg-slate-100 text-slate-600 px-1.5 py-px text-[10px] font-bold">Systel</span>}
                    {interno && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 text-amber-800 px-1.5 py-px text-[10px] font-bold">
                            <Lock className="w-2.5 h-2.5" /> Nota interna
                        </span>
                    )}
                    <span className="basis-full sm:basis-auto sm:ml-auto"><Hora d={msg.creado_en} /></span>
                </header>
                <div className="px-4 pb-3 pt-1.5">
                    <div
                        className="prose prose-sm max-w-none text-slate-700 break-words [&_*]:max-w-full [&_p]:my-1 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0 max-h-[420px] overflow-y-auto custom-scrollbar"
                        dangerouslySetInnerHTML={{ __html: msg.mensaje }}
                    />
                    {msg.adjuntos?.length > 0 && <Adjuntos urls={msg.adjuntos} compact />}
                </div>
            </article>
        </li>
    );
}
