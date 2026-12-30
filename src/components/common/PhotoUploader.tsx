import { useRef, useState } from 'react';
import { Camera, Loader2, X } from 'lucide-react';
import { compressImageFile, type CompressedImageResult } from '../../services/imageService';

export interface StagedPhoto {
  tempId: string;
  previewUrl: string;
  data: CompressedImageResult;
}

interface PhotoUploaderProps {
  existingPhotoIds: string[];
  photoUrls: Record<string, string>;
  stagedPhotos: StagedPhoto[];
  maxPhotos?: number;
  onRemoveExisting: (photoId: string) => void;
  onAddStaged: (items: StagedPhoto[]) => void;
  onRemoveStaged: (tempId: string) => void;
  onPreview: (urls: string[], index: number, title: string) => void;
  onError: (msg: string) => void;
  label?: string;
}

export function PhotoUploader({
  existingPhotoIds,
  photoUrls,
  stagedPhotos,
  maxPhotos = 5,
  onRemoveExisting,
  onAddStaged,
  onRemoveStaged,
  onPreview,
  onError,
  label = '照片附件（自動壓縮，最多 5 張）',
}: PhotoUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [compressing, setCompressing] = useState(false);

  const totalCount = existingPhotoIds.length + stagedPhotos.length;
  const remaining = Math.max(0, maxPhotos - totalCount);

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const toProcess = files.slice(0, remaining);
    if (files.length > remaining) {
      onError(`上限為 ${maxPhotos} 張，僅加入前 ${remaining} 張照片`);
    }
    if (toProcess.length === 0) return;

    setCompressing(true);
    try {
      const results: StagedPhoto[] = [];
      for (const file of toProcess) {
        const compressed = await compressImageFile(file);
        results.push({
          tempId: `tmp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          previewUrl: URL.createObjectURL(compressed.blob),
          data: compressed,
        });
      }
      onAddStaged(results);
    } catch (err) {
      onError(err instanceof Error ? err.message : '圖片處理失敗');
    } finally {
      setCompressing(false);
    }
  };

  const allPreviewUrls = [
    ...existingPhotoIds.map((id) => photoUrls[id]).filter(Boolean),
    ...stagedPhotos.map((s) => s.previewUrl),
  ];

  return (
    <div className="field">
      <div className="flex-between">
        <span className="field-label">{label}</span>
        <span className="field-hint tabular-nums">
          {totalCount} / {maxPhotos}
        </span>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        style={{ display: 'none' }}
        onChange={handleFiles}
      />
      <div className="photo-grid">
        {existingPhotoIds.map((pid, idx) => {
          const url = photoUrls[pid];
          if (!url) return null;
          return (
            <div key={pid} className="photo-thumb-wrap">
              <img
                src={url}
                alt="已上傳附件"
                onClick={() => onPreview(allPreviewUrls, idx, '附件照片預覽')}
              />
              <button
                type="button"
                className="photo-remove-btn"
                onClick={() => onRemoveExisting(pid)}
                aria-label="移除照片"
              >
                <X size={12} />
              </button>
            </div>
          );
        })}

        {stagedPhotos.map((item, sIdx) => (
          <div key={item.tempId} className="photo-thumb-wrap">
            <img
              src={item.previewUrl}
              alt="待儲存照片"
              onClick={() =>
                onPreview(allPreviewUrls, existingPhotoIds.length + sIdx, '待儲存照片預覽')
              }
            />
            <button
              type="button"
              className="photo-remove-btn"
              onClick={() => onRemoveStaged(item.tempId)}
              aria-label="移除照片"
            >
              <X size={12} />
            </button>
          </div>
        ))}

        {remaining > 0 && (
          <button
            type="button"
            className="btn btn-secondary"
            style={{ width: 72, height: 72, flexDirection: 'column', gap: 4, padding: 6 }}
            disabled={compressing}
            onClick={() => inputRef.current?.click()}
          >
            {compressing ? <Loader2 size={18} className="spin" /> : <Camera size={18} />}
            <span style={{ fontSize: '0.6875rem' }}>{compressing ? '壓縮中' : '新增'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
