import React, { useState, useCallback, useEffect, useRef } from 'react';
import type { DownloadProgress } from './types';
import { DownloadStatusEnum } from './types';
import { DownloadProgressDisplay } from './components/DownloadProgressDisplay';
import { DownloadIcon, FolderIcon } from './components/Icons';
import { FileUploader } from './components/FileUploader';

// Tipos para a API de Acesso ao Sistema de Arquivos e XLSX
declare global {
    interface Window {
        showDirectoryPicker(): Promise<FileSystemDirectoryHandle>;
        XLSX: any;
    }

    interface FileSystemHandle {
        queryPermission(descriptor?: { mode?: 'read' | 'readwrite' }): Promise<PermissionState>;
        requestPermission(descriptor?: { mode?: 'read' | 'readwrite' }): Promise<PermissionState>;
    }

    interface FileSystemDirectoryHandle extends FileSystemHandle {
        getFileHandle(name: string, options?: { create?: boolean }): Promise<FileSystemFileHandle>;
        values(): AsyncIterable<FileSystemFileHandle | FileSystemDirectoryHandle>;
        name: string;
    }

    interface FileSystemFileHandle extends FileSystemHandle {
        createWritable(): Promise<FileSystemWritableFileStream>;
    }

    interface FileSystemWritableFileStream extends WritableStream {
        write(data: any): Promise<void>;
        close(): Promise<void>;
    }
}

const App: React.FC = () => {
    // State for Link Input
    const [linksInput, setLinksInput] = useState<string>('');
    
    // State for Excel Input
    const [excelFile, setExcelFile] = useState<File | null>(null);
    const [excelLinks, setExcelLinks] = useState<string[]>([]);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // General State
    const [directoryHandle, setDirectoryHandle] = useState<FileSystemDirectoryHandle | null>(null);
    const [downloadProgress, setDownloadProgress] = useState<DownloadProgress[]>([]);
    const [isDownloading, setIsDownloading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [isPickerSupported, setIsPickerSupported] = useState<boolean>(false);

    useEffect(() => {
        let supported = false;
        if ('showDirectoryPicker' in window) {
            if (window.self === window.top) {
                supported = true;
            } else {
                try {
                    // eslint-disable-next-line @typescript-eslint/no-unused-vars
                    const _ = window.top.location.hostname;
                    supported = true; 
                } catch (e) {
                    supported = false; 
                }
            }
        }
        setIsPickerSupported(supported);
    }, []);

    const resetState = () => {
        setLinksInput('');
        setExcelFile(null);
        setExcelLinks([]);
        if (fileInputRef.current) fileInputRef.current.value = '';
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

    const handleFileChange = async (file: File | null) => {
        setExcelFile(file);
        setExcelLinks([]);
        setError(null);

        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const data = e.target?.result;
                    const workbook = window.XLSX.read(data, { type: 'binary' });
                    const firstSheetName = workbook.SheetNames[0];
                    const worksheet = workbook.Sheets[firstSheetName];
                    
                    const links: string[] = [];
                    // Itera sobre todas as células para encontrar links
                    Object.keys(worksheet).forEach(key => {
                        if (key.startsWith('!')) return;
                        const cell = worksheet[key];
                        if (cell.v && typeof cell.v === 'string') {
                            const val = cell.v.trim();
                            if (val.startsWith('http://') || val.startsWith('https://')) {
                                links.push(val);
                            }
                        }
                    });

                    if (links.length === 0) {
                        setError('Nenhum link encontrado no arquivo Excel.');
                    } else {
                        setExcelLinks(links);
                    }
                } catch (err) {
                    console.error("Error parsing Excel:", err);
                    setError('Erro ao ler o arquivo Excel. Certifique-se que é um arquivo válido.');
                }
            };
            reader.readAsBinaryString(file);
        }
    };

    // Verify permission for File System Access API
    const verifyPermission = async (fileHandle: FileSystemDirectoryHandle, readWrite: boolean) => {
        const options: any = {
            mode: readWrite ? 'readwrite' : 'read',
        };
        // Check if permission was already granted. If so, return true.
        if ((await fileHandle.queryPermission(options)) === 'granted') {
            return true;
        }
        // Request permission. If the user grants permission, return true.
        if ((await fileHandle.requestPermission(options)) === 'granted') {
            return true;
        }
        // The user didn't grant permission, so return false.
        return false;
    };

    // Helper function to handle the complex fetching logic with proxies
    const robustFetch = async (url: string): Promise<Blob> => {
        // Check for Mixed Content (Secure App -> Insecure Link)
        const isMixedContent = window.location.protocol === 'https:' && url.startsWith('http:');
        
        // Strategy 1: Direct Fetch
        if (!isMixedContent) {
            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 8000);
                const response = await fetch(url, { 
                    method: 'GET', 
                    mode: 'cors', 
                    credentials: 'omit',
                    referrerPolicy: 'no-referrer',
                    signal: controller.signal
                });
                clearTimeout(timeoutId);
                if (response.ok) return await response.blob();
            } catch (e) {
                console.warn(`Direct fetch failed for ${url}`);
            }
        }

        // Strategy 2: Proxy Strategy with IP Bypass
        const ipToNipIo = (u: string): string | null => {
            try {
                const urlObj = new URL(u);
                if (/^(\d{1,3}\.){3}\d{1,3}$/.test(urlObj.hostname)) {
                    urlObj.hostname = `${urlObj.hostname}.nip.io`;
                    return urlObj.toString();
                }
                return null;
            } catch (e) {
                return null;
            }
        };

        const nipIoUrl = ipToNipIo(url);
        
        const targets = [url];
        if (nipIoUrl) targets.push(nipIoUrl);

        const proxies = [
            (u: string) => `https://corsproxy.io/?${encodeURIComponent(u)}`,
            (u: string) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`,
            (u: string) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(u)}`,
            (u: string) => `https://thingproxy.freeboard.io/fetch/${u}`
        ];

        for (const targetUrl of targets) {
            for (const proxyGen of proxies) {
                try {
                    const proxyUrl = proxyGen(targetUrl);
                    
                    const controller = new AbortController();
                    const timeoutId = setTimeout(() => controller.abort(), 15000); 
                    
                    const response = await fetch(proxyUrl, { 
                        credentials: 'omit',
                        signal: controller.signal
                    });
                    clearTimeout(timeoutId);

                    if (response.ok) return await response.blob();
                } catch (e) {
                    // Continue to next proxy
                }
            }
        }

        throw new Error("Falha. Tente o Link Direto.");
    };

    const handleDownload = useCallback(async () => {
        const manualUrls = (linksInput.match(/(https?:\/\/[^\s;,\n<>"]+)/g) || []);
        const allUrls = [...new Set([...manualUrls, ...excelLinks])];
        
        const validUrls = allUrls.filter(url => url.length > 5);

        if (validUrls.length === 0) {
            setError('Nenhuma URL válida encontrada (Excel ou Manual).');
            return;
        }

        setError(null);

        // 1. Prepare Tasks and Filenames
        const tasks = validUrls.map((url, index) => {
             // Extract filename, remove query params, fallback to index
             let filename = 'download.mp4';
             try {
                const urlObj = new URL(url);
                const pathParts = urlObj.pathname.split('/');
                const lastPart = pathParts[pathParts.length - 1];
                if (lastPart && lastPart.trim() !== '') {
                    filename = lastPart;
                } else {
                    filename = `video_${index + 1}.mp4`;
                }
             } catch (e) {
                filename = `video_${index + 1}.mp4`;
             }
             
             // Basic sanitization
             filename = filename.replace(/[^a-zA-Z0-9\.\-_]/g, '_');
             
             return { url, filename, fileHandle: null as FileSystemFileHandle | null };
        });

        // 2. Pre-create file handles (CRITICAL: Must be done before async fetches to keep user activation)
        if (directoryHandle && isPickerSupported) {
            const hasPermission = await verifyPermission(directoryHandle, true);
            if (!hasPermission) {
                setError("Permissão de escrita negada na pasta selecionada. Usando download padrão.");
                setDirectoryHandle(null); // Fallback to standard
            } else {
                try {
                    for (const task of tasks) {
                        // Create placeholder files
                        const handle = await directoryHandle.getFileHandle(task.filename, { create: true });
                        task.fileHandle = handle;
                    }
                } catch (err) {
                    console.error("Error creating file handles:", err);
                    setError("Erro ao criar arquivos na pasta. Alguns downloads podem ser feitos via navegador.");
                }
            }
        }

        // 3. Start Download Process
        setIsDownloading(true);
        const initialProgress = tasks.map(t => ({
            url: t.url,
            filename: t.filename,
            status: DownloadStatusEnum.PENDING,
        }));
        setDownloadProgress(initialProgress);

        for (let i = 0; i < tasks.length; i++) {
            const task = tasks[i];
            
            setDownloadProgress(prev => prev.map(p => p.url === task.url ? { ...p, status: DownloadStatusEnum.DOWNLOADING } : p));
            
            try {
                const blob = await robustFetch(task.url);

                if (task.fileHandle) {
                    // Write to pre-created handle
                    const writable = await task.fileHandle.createWritable();
                    await writable.write(blob);
                    await writable.close();
                } else {
                    // Fallback to basic download
                    const link = document.createElement('a');
                    link.href = URL.createObjectURL(blob);
                    link.download = task.filename;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    URL.revokeObjectURL(link.href);
                }
                
                setDownloadProgress(prev => prev.map(p => p.url === task.url ? { ...p, status: DownloadStatusEnum.SUCCESS } : p));
            } catch (downloadError) {
                console.error('Download error:', downloadError);
                let errorMessage = (downloadError as Error).message;
                
                if (errorMessage.includes('Failed to fetch')) {
                     errorMessage = "Erro de Rede. Tente o Link Direto.";
                }

                setDownloadProgress(prev => prev.map(p => p.url === task.url ? { 
                    ...p, 
                    status: DownloadStatusEnum.ERROR, 
                    error: errorMessage 
                } : p));
            }
        }
        setIsDownloading(false);
    }, [linksInput, excelLinks, directoryHandle, isPickerSupported]);

    return (
        <div className="min-h-screen bg-gray-900 text-white flex flex-col items-center justify-center p-4 font-sans">
            <div className="w-full max-w-4xl bg-gray-800 rounded-2xl shadow-2xl p-6 md:p-8 space-y-6 border border-gray-700">
                <header className="text-center">
                    <h1 className="text-3xl md:text-4xl font-bold text-cyan-400">Video Downloader</h1>
                    <p className="text-gray-400 mt-2">Baixe vídeos via Excel ou Cole os Links diretamente.</p>
                </header>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Coluna 1: Input Excel */}
                    <div className="space-y-4">
                        <div className="p-4 bg-gray-900/50 rounded-lg border border-gray-600 h-full">
                            <h2 className="font-semibold text-lg text-gray-200 mb-4 flex items-center">
                                <span className="flex items-center justify-center w-6 h-6 bg-cyan-500 rounded-full mr-3 text-gray-900 font-bold text-sm">A</span>
                                Importar Excel (.xlsx)
                            </h2>
                            <FileUploader 
                                file={excelFile}
                                onFileChange={handleFileChange}
                                disabled={isDownloading}
                                inputRef={fileInputRef}
                            />
                            {excelLinks.length > 0 && (
                                <p className="text-green-400 text-sm mt-2 text-center">
                                    {excelLinks.length} links encontrados no arquivo.
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Coluna 2: Input Manual */}
                    <div className="space-y-4">
                        <div className="p-4 bg-gray-900/50 rounded-lg border border-gray-600 h-full">
                            <h2 className="font-semibold text-lg text-gray-200 mb-4 flex items-center">
                                <span className="flex items-center justify-center w-6 h-6 bg-cyan-500 rounded-full mr-3 text-gray-900 font-bold text-sm">B</span>
                                Colar Links Manualmente
                            </h2>
                            <textarea
                                value={linksInput}
                                onChange={(e) => setLinksInput(e.target.value)}
                                disabled={isDownloading}
                                placeholder="http://exemplo.com/video1.mp4&#10;http://exemplo.com/video2.mp4"
                                className="w-full h-32 p-3 bg-gray-700 border border-gray-600 rounded-lg text-gray-200 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 transition disabled:cursor-not-allowed disabled:opacity-50 text-sm"
                            />
                        </div>
                    </div>
                </div>

                {/* Configurações de Download */}
                <div className="space-y-4">
                     <div className="p-4 bg-gray-900/50 rounded-lg border border-gray-600">
                        <h2 className="font-semibold text-lg text-gray-200 mb-2 flex items-center">
                            <span className="flex items-center justify-center w-6 h-6 bg-cyan-500 rounded-full mr-3 text-gray-900 font-bold text-sm">2</span>
                            {isPickerSupported ? 'Selecione a Pasta de Destino' : 'Pasta de Destino'}
                        </h2>
                        {isPickerSupported ? (
                            <div className="flex flex-col sm:flex-row items-center gap-3">
                                <button
                                    onClick={handleSelectFolder}
                                    disabled={isDownloading}
                                    className="flex-1 w-full flex items-center justify-center gap-2 bg-gray-600 hover:bg-gray-700 disabled:bg-gray-700 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-lg transition-all duration-300"
                                >
                                    <FolderIcon />
                                    {directoryHandle ? `Pasta: ${directoryHandle.name}` : 'Selecionar Pasta'}
                                </button>
                                <p className="text-xs text-gray-500 text-center sm:text-left flex-shrink-0">Padrão: Pasta 'Downloads'</p>
                            </div>
                        ) : (
                            <div className="text-center p-3 bg-gray-700/50 rounded-lg">
                                <p className="text-sm text-gray-400">A seleção de pasta não é suportada neste ambiente. Os arquivos irão para 'Downloads'.</p>
                            </div>
                        )}
                    </div>

                    <div className="p-4 bg-gray-900/50 rounded-lg border border-gray-600">
                        <button
                            onClick={handleDownload}
                            disabled={(!linksInput && excelLinks.length === 0) || isDownloading}
                            className="w-full flex items-center justify-center gap-2 bg-cyan-600 hover:bg-cyan-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-4 px-4 rounded-lg transition-all duration-300 transform hover:scale-[1.01] disabled:scale-100 shadow-lg"
                        >
                            <DownloadIcon />
                            {isDownloading ? 'Baixando...' : `Baixar ${(linksInput.match(/http/g)?.length || 0) + excelLinks.length} Vídeos`}
                        </button>
                         {(!isDownloading && (linksInput || downloadProgress.length > 0 || excelFile)) && (
                            <button
                                onClick={resetState}
                                className="w-full text-center text-sm text-gray-400 hover:text-cyan-400 mt-3 underline"
                            >
                                Limpar tudo e começar de novo
                            </button>
                        )}
                    </div>
                </div>

                {error && (
                    <div className="bg-red-900/50 border border-red-700 text-red-300 px-4 py-3 rounded-lg flex items-center gap-2" role="alert">
                        <span className="font-bold">Aviso:</span> {error}
                    </div>
                )}

                {downloadProgress.length > 0 && (
                    <DownloadProgressDisplay progress={downloadProgress} />
                )}
            </div>
        </div>
    );
};

export default App;