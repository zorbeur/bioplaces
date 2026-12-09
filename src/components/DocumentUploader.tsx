import React, { useRef, useState } from 'react';
import { 
  Upload, 
  FileText, 
  CheckCircle, 
  AlertCircle, 
  X, 
  ShieldCheck, 
  Eye, 
  FileCheck, 
  ExternalLink,
  ZoomIn
} from 'lucide-react';

interface DocumentUploaderProps {
  id?: string;
  label: string;
  sublabel?: string;
  required?: boolean;
  docType: 'vehicle_paper' | 'identity_card' | 'driver_license';
  currentFileName: string;
  onFileSelected: (fileName: string, fileData?: string, fileSize?: string) => void;
  onClearFile?: () => void;
}

export function DocumentUploader({
  id,
  label,
  sublabel,
  required = true,
  docType,
  currentFileName,
  onFileSelected,
  onClearFile
}: DocumentUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileType, setFileType] = useState<'image' | 'pdf' | null>(null);
  const [fileSizeStr, setFileSizeStr] = useState<string>('');
  const [scanStatus, setScanStatus] = useState<'idle' | 'valid' | 'invalid'>('idle');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [infoNote, setInfoNote] = useState<string>('');
  const [showModalPreview, setShowModalPreview] = useState<boolean>(false);

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' octets';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' Ko';
    return (bytes / (1024 * 1024)).toFixed(1) + ' Mo';
  };

  const readAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => reject(new Error('Lecture impossible'));
      reader.readAsDataURL(file);
    });

  const compressImageToDataUrl = (file: File): Promise<string> =>
    new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 900;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(url);
            resolve('');
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.75);
          URL.revokeObjectURL(url);
          resolve(dataUrl.length <= 540_000 ? dataUrl : '');
        } catch {
          URL.revokeObjectURL(url);
          resolve('');
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve('');
      };
      img.src = url;
    });

  const processFile = async (file: File) => {
    setErrorMsg('');
    setInfoNote('');

    const isImage = file.type.startsWith('image/') || Boolean(file.name.match(/\.(png|jpe?g|webp)$/i));
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

    if (!isImage && !isPdf) {
      setErrorMsg('Format de fichier non pris en charge. Veuillez importer un document PDF, PNG ou JPG.');
      setScanStatus('invalid');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('Le document sélectionné dépasse la taille maximale autorisée (10 Mo).');
      setScanStatus('invalid');
      return;
    }

    const sizeFormatted = formatFileSize(file.size);
    setFileSizeStr(sizeFormatted);

    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    setFileType(isPdf ? 'pdf' : 'image');

    let persistedDataUrl = '';
    if (isImage) {
      persistedDataUrl = await compressImageToDataUrl(file);
      if (!persistedDataUrl && file.size <= 380 * 1024) {
        persistedDataUrl = await readAsDataUrl(file).catch(() => '');
      }
    } else if (isPdf) {
      if (file.size <= 380 * 1024) {
        persistedDataUrl = await readAsDataUrl(file).catch(() => '');
      } else {
        setInfoNote('PDF > 380 Ko : aperçu local actif, nom du document transmis à l’administration.');
      }
    }

    setScanStatus('valid');
    onFileSelected(file.name, persistedDataUrl, sizeFormatted);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      processFile(files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      processFile(files[0]);
    }
  };

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    setFileType(null);
    setFileSizeStr('');
    setScanStatus('idle');
    setErrorMsg('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (onClearFile) {
      onClearFile();
    } else {
      onFileSelected('');
    }
  };

  const isUploaded = Boolean(currentFileName && scanStatus !== 'invalid');
  const inputId = id || `doc-input-${docType}-${label.replace(/\s+/g, '-').toLowerCase()}`;

  return (
    <div className="space-y-1.5 text-left">
      <div className="flex items-center justify-between">
        <label htmlFor={inputId} className="text-slate-800 text-[11px] font-bold block cursor-pointer">
          {label} {required && <span className="text-amber-600">*</span>}
        </label>
        {sublabel && (
          <span className="text-[10px] text-slate-400 font-medium">{sublabel}</span>
        )}
      </div>

      {/* Hidden File Input for accessibility and native picker */}
      <input
        id={inputId}
        ref={fileInputRef}
        type="file"
        accept="application/pdf,image/png,image/jpeg,image/jpg,image/webp"
        onChange={handleFileChange}
        className="sr-only"
      />

      {!isUploaded ? (
        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`group relative border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-all duration-200 ${
            isDragging 
              ? 'border-emerald-500 bg-emerald-50/70 scale-[1.01]' 
              : 'border-slate-300 hover:border-emerald-500 bg-white hover:bg-slate-50/90 shadow-2xs'
          }`}
        >
          <div className="flex flex-col items-center justify-center gap-2">
            <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-110 group-hover:bg-emerald-100 transition-all">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-800 flex items-center justify-center gap-1.5">
                <span>Cliquez pour parcourir vos fichiers</span>
                <span className="text-slate-400 font-normal">ou glissez-déposez ici</span>
              </p>
              <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                Formats acceptés : <strong className="text-slate-600">PDF, JPG, PNG, WEBP</strong> (Max 10 Mo)
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-emerald-300 rounded-2xl p-3 shadow-2xs relative overflow-hidden space-y-2.5">
          {infoNote && (
            <p className="text-[10px] text-amber-700 font-semibold bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-xl">
              {infoNote}
            </p>
          )}

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {/* Thumbnail Icon or image */}
              <div 
                onClick={() => previewUrl && setShowModalPreview(true)}
                className="relative cursor-pointer group shrink-0"
                title="Cliquer pour prévisualiser"
              >
                {fileType === 'image' && previewUrl ? (
                  <div className="relative w-12 h-12 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shadow-2xs group-hover:ring-2 group-hover:ring-emerald-500 transition-all">
                    <img 
                      src={previewUrl} 
                      alt="Aperçu document" 
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform" 
                    />
                    <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                      <ZoomIn className="w-4 h-4" />
                    </div>
                  </div>
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex flex-col items-center justify-center shrink-0 border border-red-200 group-hover:ring-2 group-hover:ring-red-400 transition-all shadow-2xs">
                    <FileText className="w-5 h-5" />
                    <span className="text-[8px] font-black uppercase tracking-wider text-red-700">PDF</span>
                  </div>
                )}
              </div>
              
              {/* File Info */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-900 truncate block max-w-[180px] sm:max-w-[240px]">
                    {currentFileName}
                  </span>
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[10px] text-slate-400 font-medium">
                    {fileSizeStr || 'Document joint'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <ShieldCheck className="w-3 h-3" />
                    Prêt pour contrôle admin
                  </span>
                </div>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex items-center gap-1 shrink-0">
              {previewUrl && (
                <button
                  type="button"
                  onClick={() => setShowModalPreview(true)}
                  className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2 py-1.5 rounded-lg transition-all cursor-pointer"
                  title="Prévisualiser le document"
                >
                  <Eye className="w-3 h-3" />
                  <span>Aperçu</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-[10px] font-bold text-slate-600 hover:text-slate-900 px-2 py-1.5 rounded-lg hover:bg-slate-100 transition-all cursor-pointer"
              >
                Changer
              </button>
              <button
                type="button"
                onClick={handleRemove}
                className="p-1.5 text-slate-400 hover:text-red-500 rounded-lg hover:bg-red-50 transition-all cursor-pointer"
                title="Supprimer ce document"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Inline Live Preview Box */}
          {previewUrl && (
            <div className="pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                  <FileCheck className="w-3 h-3 text-emerald-600" />
                  Prévisualisation directe ({fileType === 'pdf' ? 'Document PDF' : 'Image'})
                </span>
                <button
                  type="button"
                  onClick={() => setShowModalPreview(true)}
                  className="text-[10px] font-bold text-emerald-600 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                >
                  Plein écran <ExternalLink className="w-2.5 h-2.5" />
                </button>
              </div>

              {fileType === 'image' ? (
                <div 
                  onClick={() => setShowModalPreview(true)}
                  className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50 max-h-36 flex items-center justify-center cursor-pointer group"
                >
                  <img 
                    src={previewUrl} 
                    alt="Aperçu document" 
                    className="max-h-36 w-auto object-contain rounded-lg"
                  />
                  <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[11px] font-bold gap-1.5">
                    <ZoomIn className="w-4 h-4" />
                    <span>Cliquez pour agrandir</span>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
                  <iframe
                    src={`${previewUrl}#toolbar=0&navpanes=0`}
                    title="Aperçu PDF"
                    className="w-full h-36 border-0"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-1.5 text-red-600 text-[10px] font-semibold mt-1">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* FULLSCREEN / LIGHTBOX MODAL PREVIEW */}
      {showModalPreview && previewUrl && (
        <div 
          onClick={() => setShowModalPreview(false)}
          className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-[200] flex items-center justify-center p-4"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-3xl w-full max-h-[85vh] flex flex-col overflow-hidden animate-slide-up"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-600" />
                <span className="text-xs font-bold text-slate-800 truncate max-w-xs sm:max-w-md">
                  {label} — {currentFileName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowModalPreview(false)}
                className="text-slate-400 hover:text-slate-700 font-bold p-1 rounded-lg hover:bg-slate-200 transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Viewer Body */}
            <div className="p-4 flex-1 overflow-auto flex items-center justify-center bg-slate-100 min-h-[300px]">
              {fileType === 'image' ? (
                <img
                  src={previewUrl}
                  alt="Prévisualisation complète"
                  className="max-h-[60vh] max-w-full rounded-xl object-contain shadow-sm"
                />
              ) : (
                <iframe
                  src={previewUrl}
                  title="Document PDF"
                  className="w-full h-[60vh] rounded-xl border border-slate-300 bg-white"
                />
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between bg-white text-[11px] text-slate-500">
              <span>{fileSizeStr} • Prêt pour validation</span>
              <button
                type="button"
                onClick={() => setShowModalPreview(false)}
                className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-4 py-2 rounded-xl text-xs transition-all cursor-pointer"
              >
                Fermer l&apos;aperçu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
