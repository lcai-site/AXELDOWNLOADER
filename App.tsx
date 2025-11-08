import React, { useState, useCallback, useEffect } from 'react';
import type { DownloadProgress } from './types';
import { DownloadStatusEnum } from './types';
import { DownloadProgressDisplay } from './components/DownloadProgressDisplay';
import { DownloadIcon, FolderIcon } from './components/Icons';

// Tipos para a API de Acesso ao Sistema de Arquivos, pois podem não estar no escopo global padrão.
declare global {
    interface Window {
        showDirectoryPicker(): Promise<FileSystemDirectoryHandle>;
    }

    interface FileSystemDirectoryHandle {
        getFileHandle(name: string, options?: { create?: boolean }): Promise<FileSystemFileHandle>;
        values(): AsyncIterable<FileSystemFileHandle | FileSystemDirectoryHandle>;
        name: string;
    }

    interface FileSystemFileHandle {
        createWritable(): Promise<FileSystemWritableFileStream>;
    }

    interface FileSystemWritableFileStream extends WritableStream {
        write(data: any): Promise<void>;
        close(): Promise<void>;
    }
}


const App: React.FC = () => {
    const [linksInput, setLinksInput] = useState<string>('');
    const [directoryHandle, setDirectoryHandle] = useState<FileSystemDirectoryHandle | null>(null);
    const [downloadProgress, setDownloadProgress] = useState<DownloadProgress[]>([]);
    const [isDownloading, setIsDownloading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [isPickerSupported, setIsPickerSupported] = useState<boolean>(false);

    useEffect(() => {
        let supported = false;
        if ('showDirectoryPicker' in window) {
            if (window.self === window.top) {
                // Não está em um iframe, então é suportado.
                supported = true;
            } else {
                // Está em um iframe, verifique se é da mesma origem.
                try {
                    // Este acesso falhará em um contexto de origem cruzada.
                    // eslint-disable-next-line @typescript-eslint/no-unused-vars
                    const _ = window.top.location.hostname;
                    supported = true; // Mesma origem, suportado.
                } catch (e) {
                    supported = false; // Origem cruzada, não suportado.
                }
            }
        }
        setIsPickerSupported(supported);
    }, []);

    const resetState = () => {
        setLinksInput('');
        setDirectoryHandle(null);
        setDownloadProgress([]);
        setIsDownloading(false);
        setError(null);
    };

    const handleSelectFolder = async () => {
        if (!isPickerSupported) return;
        try {
            const handle = await window.showDirectoryPicker();
            setDirectoryHandle(handle);
            setError(null);
        } catch (err) {
            console.error("Error selecting directory:", err);
            if ((err as Error).name !== 'AbortError') {
                 setError('Falha ao selecionar o diretório. Os downloads irão para a pasta padrão.');
            }
        }
    };

    const handleDownload = useCallback(async () => {
        if (!linksInput) {
            setError('Por favor, cole os links para iniciar o download.');
            return;
        }

        setIsDownloading(true);
        setError(null);

        try {
            const urlRegex = /(https?:\/\/[^\s;,\n<>"]+)/g;
            const foundUrls = linksInput.match(urlRegex) || [];
            const urls = foundUrls.filter(url => /\.(mp4|mov|avi|mkv|webm)$/i.test(url));

            if (urls.length === 0) {
                setError('Nenhuma URL de vídeo válida encontrada.');
                setIsDownloading(false);
                return;
            }
            
            const initialProgress = urls.map(url => ({
                url,
                filename: url.substring(url.lastIndexOf('/') + 1),
                status: DownloadStatusEnum.PENDING,
            }));
            setDownloadProgress(initialProgress);

            for (let i = 0; i < urls.length; i++) {
                const currentUrl = urls[i];
                const filename = currentUrl.substring(currentUrl.lastIndexOf('/') + 1) || `video_${i + 1}.mp4`;
                
                setDownloadProgress(prev => prev.map(p => p.url === currentUrl ? { ...p, status: DownloadStatusEnum.DOWNLOADING } : p));
                
                try {
                    const response = await fetch(currentUrl);
                    if (!response.ok) {
                        throw new Error(`Falha na rede: ${response.statusText}`);
                    }
                    const blob = await response.blob();

                    if (directoryHandle && isPickerSupported) {
                        const fileHandle = await directoryHandle.getFileHandle(filename, { create: true });
                        const writable = await fileHandle.createWritable();
                        await writable.write(blob);
                        await writable.close();
                    } else {
                        // Fallback para o método de link
                        const link = document.createElement('a');
                        link.href = URL.createObjectURL(blob);
                        link.download = filename;
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                        URL.revokeObjectURL(link.href);
                    }
                    
                    setDownloadProgress(prev => prev.map(p => p.url === currentUrl ? { ...p, status: DownloadStatusEnum.SUCCESS } : p));
                } catch (downloadError) {
                    console.error('Download error:', downloadError);
                    setDownloadProgress(prev => prev.map(p => p.url === currentUrl ? { ...p, status: DownloadStatusEnum.ERROR, error: (downloadError as Error).message } : p));
                }
            }
        } catch (err) {
            console.error("Error processing links:", err);
            setError('Ocorreu um erro ao processar os links.');
        } finally {
            setIsDownloading(false);
        }
    }, [linksInput, directoryHandle, isPickerSupported]);

    return (
        <div className="min-h-screen bg-gray-900 text-white flex flex-col items-center justify-center p-4 font-sans">
            <div className="w-full max-w-2xl bg-gray-800 rounded-2xl shadow-2xl p-6 md:p-8 space-y-6 border border-gray-700">
                <header className="text-center">
                    <h1 className="text-3xl md:text-4xl font-bold text-cyan-400">Video Downloader</h1>
                    <p className="text-gray-400 mt-2">Cole os links e baixe os vídeos para uma pasta de sua escolha.</p>
                </header>

                <div className="space-y-4">
                    <div className="p-4 bg-gray-900/50 rounded-lg border border-gray-600">
                        <h2 className="font-semibold text-lg text-gray-200 mb-2 flex items-center">
                            <span className="flex items-center justify-center w-6 h-6 bg-cyan-500 rounded-full mr-3 text-gray-900 font-bold text-sm">1</span>
                            Cole os Links dos Vídeos
                        </h2>
                        <textarea
                            value={linksInput}
                            onChange={(e) => setLinksInput(e.target.value)}
                            disabled={isDownloading}
                            placeholder="Cole os links aqui, um por linha, separados por espaço, vírgula..."
                            className="w-full h-32 p-3 bg-gray-700 border border-gray-600 rounded-lg text-gray-200 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 transition disabled:cursor-not-allowed disabled:opacity-50"
                        />
                    </div>

                    <div className="p-4 bg-gray-900/50 rounded-lg border border-gray-600">
                        <h2 className="font-semibold text-lg text-gray-200 mb-2 flex items-center">
                            <span className="flex items-center justify-center w-6 h-6 bg-cyan-500 rounded-full mr-3 text-gray-900 font-bold text-sm">2</span>
                            {isPickerSupported ? 'Selecione a Pasta de Destino (Opcional)' : 'Pasta de Destino'}
                        </h2>
                        {isPickerSupported ? (
                            <>
                                <button
                                    onClick={handleSelectFolder}
                                    disabled={isDownloading}
                                    className="w-full flex items-center justify-center gap-2 bg-gray-600 hover:bg-gray-700 disabled:bg-gray-700 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-lg transition-all duration-300"
                                >
                                    <FolderIcon />
                                    {directoryHandle ? `Pasta: ${directoryHandle.name}` : 'Selecionar Pasta'}
                                </button>
                                <p className="text-xs text-gray-500 text-center mt-2">Se nenhuma pasta for selecionada, os arquivos serão salvos em 'Downloads'.</p>
                            </>
                        ) : (
                            <div className="text-center p-3 bg-gray-700/50 rounded-lg">
                                <p className="text-sm text-gray-400">A seleção de pasta não é suportada neste ambiente de pré-visualização por motivos de segurança.</p>
                                <p className="text-sm text-gray-400 mt-1 font-semibold">Os arquivos serão salvos na sua pasta de 'Downloads' padrão.</p>
                            </div>
                        )}
                    </div>

                    <div className="p-4 bg-gray-900/50 rounded-lg border border-gray-600">
                        <h2 className="font-semibold text-lg text-gray-200 mb-2 flex items-center">
                            <span className="flex items-center justify-center w-6 h-6 bg-cyan-500 rounded-full mr-3 text-gray-900 font-bold text-sm">3</span>
                            Iniciar o Download
                        </h2>
                        <button
                            onClick={handleDownload}
                            disabled={!linksInput || isDownloading}
                            className="w-full flex items-center justify-center gap-2 bg-cyan-600 hover:bg-cyan-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-lg transition-all duration-300 transform hover:scale-105 disabled:scale-100"
                        >
                            <DownloadIcon />
                            {isDownloading ? 'Baixando...' : 'Baixar Vídeos'}
                        </button>
                         {(!isDownloading && (linksInput || downloadProgress.length > 0)) && (
                            <button
                                onClick={resetState}
                                className="w-full text-center text-sm text-gray-400 hover:text-cyan-400 mt-3"
                            >
                                Começar de novo
                            </button>
                        )}
                    </div>
                </div>

                {error && (
                    <div className="bg-red-900/50 border border-red-700 text-red-300 px-4 py-3 rounded-lg" role="alert">
                        <p>{error}</p>
                    </div>
                )}

                {downloadProgress.length > 0 && (
                    <DownloadProgressDisplay progress={downloadProgress} />
                )}
            </div>
            <footer className="text-center text-gray-600 text-sm mt-8">
                <p>Criado com React e Tailwind CSS.</p>
            </footer>
        </div>
    );
};

export default App;