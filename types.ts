
export enum DownloadStatusEnum {
    PENDING = 'pending',
    DOWNLOADING = 'downloading',
    SUCCESS = 'success',
    ERROR = 'error'
}

export type DownloadStatus = DownloadStatusEnum.PENDING | DownloadStatusEnum.DOWNLOADING | DownloadStatusEnum.SUCCESS | DownloadStatusEnum.ERROR;

export interface DownloadProgress {
    url: string;
    filename: string;
    status: DownloadStatus;
    error?: string;
}
