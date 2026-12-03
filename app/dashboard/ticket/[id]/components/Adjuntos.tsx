import { FileText, Image as ImageIcon, FileSpreadsheet, File } from 'lucide-react';

const isImageUrl = (url: string) => {
    const u = url.toLowerCase();
    const ext = u.split('?')[0].split('.').pop() || '';
    return ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext) || u.includes('blob');
};

const fileName = (url: string, i: number) => url.split('/').pop()?.split('_').slice(1).join('_') || `Archivo ${i + 1}`;

const FileIcon = ({ url }: { url: string }) => {
    const ext = url.split('.').pop()?.toLowerCase() || '';
    if (ext.includes('pdf')) return <FileText className="w-4 h-4 text-rose-500" />;
    if (isImageUrl(url)) return <ImageIcon className="w-4 h-4 text-sky-500" />;
    if (ext.includes('xlsx') || ext.includes('csv')) return <FileSpreadsheet className="w-4 h-4 text-emerald-500" />;
    return <File className="w-4 h-4 text-slate-500" />;
};

export function Adjuntos({ urls, compact = false }: { urls: string[]; compact?: boolean }) {
    if (!urls?.length) return null;
    return (
        <div className="mt-2.5 flex flex-wrap gap-2">
            {urls.map((url, i) => isImageUrl(url) ? (
                <a key={i} href={url} target="_blank" rel="noreferrer" className={`block overflow-hidden rounded-xl ring-1 ring-black/5 hover:opacity-90 transition ${compact ? 'w-24 h-24' : 'w-28 h-28 sm:w-40 sm:h-32'}`}>
                    <img src={url} alt="Adjunto" className="w-full h-full object-cover" />
                </a>
            ) : (
                <a key={i} href={url} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-xl bg-white ring-1 ring-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:ring-indigo-300 transition max-w-full">
                    <FileIcon url={url} />
                    <span className="truncate max-w-[180px]">{fileName(url, i)}</span>
                </a>
            ))}
        </div>
    );
}
