
import React from 'react';
import type { DownloadProgress } from '../types';
import { DownloadStatusEnum } from '../types';
import { CheckCircleIcon, ClockIcon, DownloadingIcon, ErrorIcon } from './Icons';

interface DownloadProgressDisplayProps {
    progress: DownloadProgress[];
}

const StatusIndicator: React.FC<{ status: DownloadStatusEnum }> = ({ status }) => {
    switch (status) {
        case DownloadStatusEnum.PENDING:
            return <div className="flex items-center gap-2 text-gray-400"><ClockIcon className="w-5 h-5" /><span className="text-sm">Pendente</span></div>;
        case DownloadStatusEnum.DOWNLOADING:
            return <div className="flex items-center gap-2 text-cyan-400"><DownloadingIcon className="w-5 h-5 animate-spin" /><span className="text-sm">Baixando...</span></div>;
        case DownloadStatusEnum.SUCCESS:
            return <div className="flex items-center gap-2 text-green-400"><CheckCircleIcon className="w-5 h-5" /><span className="text-sm">Concluído</span></div>;
        case DownloadStatusEnum.ERROR:
            return <div className="flex items-center gap-2 text-red-400"><ErrorIcon className="w-5 h-5" /><span className="text-sm">Erro</span></div>;
        default:
            return null;
    }
};


export const DownloadProgressDisplay: React.FC<DownloadProgressDisplayProps> = ({ progress }) => {
    const completedCount = progress.filter(p => p.status === DownloadStatusEnum.SUCCESS).length;

    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center">
                 <h3 className="text-xl font-semibold">Progresso do Download</h3>
                 <span className="text-sm font-medium text-cyan-400 bg-gray-700 px-3 py-1 rounded-full">{completedCount} / {progress.length}</span>
            </div>
           
            <div className="max-h-60 overflow-y-auto bg-gray-900/50 p-3 rounded-lg space-y-2 border border-gray-700">
                {progress.map((item) => (
                    <div key={item.url} className="flex items-center justify-between p-2 bg-gray-800 rounded-md">
                        <p className="truncate text-sm text-gray-300 w-2/3" title={item.filename}>{item.filename}</p>
                        <StatusIndicator status={item.status as DownloadStatusEnum} />
                    </div>
                ))}
            </div>
        </div>
    );
};
