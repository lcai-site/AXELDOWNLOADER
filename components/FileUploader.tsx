
import React, { useState, useCallback } from 'react';
import { ExcelIcon, UploadIcon } from './Icons';

interface FileUploaderProps {
    file: File | null;
    onFileChange: (file: File | null) => void;
    disabled: boolean;
    inputRef: React.RefObject<HTMLInputElement>;
}

export const FileUploader: React.FC<FileUploaderProps> = ({ file, onFileChange, disabled, inputRef }) => {
    const [isDragging, setIsDragging] = useState(false);

    const handleDragEnter = useCallback((e: React.DragEvent<HTMLLabelElement>) => {
        e.preventDefault();
        e.stopPropagation();
        if (!disabled) setIsDragging(true);
    }, [disabled]);

    const handleDragLeave = useCallback((e: React.DragEvent<HTMLLabelElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
    }, []);

    const handleDragOver = useCallback((e: React.DragEvent<HTMLLabelElement>) => {
        e.preventDefault();
        e.stopPropagation();
    }, []);

    const handleDrop = useCallback((e: React.DragEvent<HTMLLabelElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        if (!disabled && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            onFileChange(e.dataTransfer.files[0]);
            e.dataTransfer.clearData();
        }
    }, [disabled, onFileChange]);

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            onFileChange(e.target.files[0]);
        }
    };

    return (
        <div>
            <label
                onDragEnter={handleDragEnter}
                onDragLeave={handleDragLeave}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                className={`flex justify-center items-center w-full px-6 py-8 border-2 ${isDragging ? 'border-cyan-400 bg-gray-700' : 'border-gray-600'} border-dashed rounded-lg cursor-pointer transition-colors duration-300 ${disabled ? 'cursor-not-allowed bg-gray-800' : 'hover:border-gray-500 bg-gray-700/50'}`}
            >
                <div className="text-center">
                    {file ? (
                        <div className="flex flex-col items-center text-green-400">
                            <ExcelIcon className="w-12 h-12 mb-2" />
                            <p className="font-semibold">{file.name}</p>
                            <p className="text-sm text-gray-400">({(file.size / 1024).toFixed(2)} KB)</p>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center text-gray-400">
                            <UploadIcon className="w-10 h-10 mb-3" />
                            <p className="font-semibold">Arraste e solte o arquivo ou <span className="text-cyan-400">clique aqui</span></p>
                            <p className="text-xs mt-1">Apenas arquivos .xlsx</p>
                        </div>
                    )}
                </div>
                <input
                    ref={inputRef}
                    type="file"
                    className="hidden"
                    accept=".xlsx, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    onChange={handleFileSelect}
                    disabled={disabled}
                />
            </label>
        </div>
    );
};
