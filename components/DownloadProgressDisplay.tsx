import React from 'react';
import type { DownloadProgress } from '../types';
import { DownloadStatusEnum } from '../types';
import { CheckCircleIcon, ClockIcon, DownloadingIcon, ErrorIcon } from './Icons';

interface DownloadProgressDisplayProps {
    progress: DownloadProgress[];
}

const StatusIndicator: React.FC<{ status: DownloadStatusEnum, error?: string, url?: string }> = ({ status, error, url }) => {
    switch (status) {
        case DownloadStatusEnum.PENDING:
            return <div className="flex items-center gap-2 text-gray-400"><ClockIcon className="w-5 h-5" /><span className="text-sm hidden sm:inline">Pendente</span></div>;
        case DownloadStatusEnum.DOWNLOADING:
            return <div className="flex items-center gap-2 text-cyan-400"><DownloadingIcon className="w-5 h-5 animate-spin" /><span className="text-sm hidden sm:inline">Baixando...</span></div>;
        case DownloadStatusEnum.SUCCESS:
            return <div className="flex items-center gap-2 text-green-400"><CheckCircleIcon className="w-5 h-5" /><span className="text-sm hidden sm:inline">Concluído</span></div>;
        case DownloadStatusEnum.ERROR:
            return (
                <div className="flex flex-col items-end gap-1">
                    <div className="flex items-center gap-2 text-red-400" title={error}>
                        <ErrorIcon className="w-5 h-5" />
                        <span className="text-sm font-bold">Erro</span>
                    </div>
                    {url && (
                        <a 
                            href={url} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className="text-xs bg-gray-700 hover:bg-gray-600 text-cyan-400 px-2 py-1 rounded transition-colors"
                        >
                            Link Direto
                        </a>
                    )}
                </div>
            );
        default:
            return null;
    }
};


export const DownloadProgressDisplay: React.FC<DownloadProgressDisplayProps> = ({ progress }) => {
    const completedCount = progress.filter(p => p.status === DownloadStatusEnum.SUCCESS).length;
    const errorCount = progress.filter(p => p.status === DownloadStatusEnum.ERROR).length;

    return (
        <div className="space-y-4 border-t border-gray-700 pt-6">
            <div className="flex justify-between items-center">
                 <h3 className="text-xl font-semibold text-gray-200">Progresso do Download</h3>
                 <div className="flex gap-2">
                    <span className="text-sm font-medium text-green-400 bg-gray-900/80 px-3 py-1 rounded-full border border-green-900">OK: {completedCount}</span>
                    {errorCount > 0 && <span className="text-sm font-medium text-red-400 bg-gray-900/80 px-3 py-1 rounded-full border border-red-900">Erro: {errorCount}</span>}
                 </div>
            </div>
           
            <div className="max-h-80 overflow-y-auto bg-gray-900/30 p-2 rounded-lg space-y-2 border border-gray-700 custom-scrollbar">
                {progress.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 bg-gray-800 rounded-md border border-gray-700 hover:border-gray-600 transition-colors">
                        <div className="flex flex-col w-2/3 pr-2">
                            <p className="truncate text-sm text-gray-200 font-medium" title={item.filename}>{item.filename}</p>
                            <p className="truncate text-xs text-gray-500" title={item.url}>{item.url}</p>
                            {item.error && <p className="text-xs text-red-400 mt-1">{item.error}</p>}
                        </div>
                        <div className="flex-shrink-0">
                            <StatusIndicator status={item.status as DownloadStatusEnum} error={item.error} url={item.url} />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};