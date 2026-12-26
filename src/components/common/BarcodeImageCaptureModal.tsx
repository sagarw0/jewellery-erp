import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  Upload,
  Trash2,
  X,
  RefreshCw,
  Check,
  Eye,
  Image as ImageIcon,
  AlertCircle,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import {
  compressCanvasSourceToDataUrl,
  compressImageFileToDataUrl,
} from '../../utils/imageUtils';

export type BarcodeImageModalMode = 'choose' | 'upload' | 'capture' | 'preview';

interface BarcodeImageCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  itemLabel: string;
  tagNo: string;
  currentImageUrl?: string;
  initialMode?: BarcodeImageModalMode;
  onSaveImage: (dataUrl: string) => void;
  onDeleteImage: () => void;
}

export const BarcodeImageCaptureModal: React.FC<BarcodeImageCaptureModalProps> = ({
  isOpen,
  onClose,
  itemLabel,
  tagNo,
  currentImageUrl,
  initialMode = 'choose',
  onSaveImage,
  onDeleteImage,
}) => {
  const { isDark } = useTheme();
  const [mode, setMode] = useState<BarcodeImageModalMode>(initialMode);
  const [draftImage, setDraftImage] = useState<string>(currentImageUrl || '');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }
    setMode(currentImageUrl && initialMode === 'preview' ? 'preview' : initialMode);
    setDraftImage(currentImageUrl || '');
    setCameraError(null);
    return () => stopCamera();
  }, [isOpen, initialMode, currentImageUrl]);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Live webcam API not supported here. Use "Capture via Device Camera" or Upload below.');
      return;
    }
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError('Camera access denied or unavailable. Use "Capture via Device Camera" or Upload an image file.');
      setCameraActive(false);
    }
  };

  useEffect(() => {
    if (isOpen && mode === 'capture') {
      startCamera();
    } else {
      stopCamera();
    }
  }, [isOpen, mode]);

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    try {
      const compressed = await compressImageFileToDataUrl(file, 900, 0.82);
      setDraftImage(compressed);
      setMode('preview');
    } catch {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setDraftImage(reader.result);
          setMode('preview');
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSnapWebcam = () => {
    const vid = videoRef.current;
    if (!vid || vid.videoWidth === 0) return;
    try {
      const dataUrl = compressCanvasSourceToDataUrl(vid, 900, 0.82);
      if (dataUrl) {
        setDraftImage(dataUrl);
        stopCamera();
        setMode('preview');
      }
    } catch {}
  };

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      data-modal-layer="true"
      style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
      className="fixed inset-0 z-[120] flex items-center justify-center p-3 bg-slate-950/75 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          stopCamera();
          onClose();
        }
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${mode === 'preview' ? 'max-w-2xl' : 'max-w-md'} rounded-2xl border shadow-2xl overflow-hidden text-xs transition-all ${
          isDark ? 'bg-[#0b1324] border-white/20 text-slate-100' : 'bg-white border-slate-300 text-slate-900'
        }`}
      >
        {/* Header */}
        <div className="px-4 py-2.5 bg-gradient-to-r from-[#880d43] via-[#97144d] to-[#6a0a34] text-white flex items-center justify-between">
          <div className="flex items-center space-x-2 min-w-0">
            <ImageIcon className="w-4 h-4 text-amber-300 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-xs font-bold truncate">Barcode Item Photo Studio</h3>
              <p className="text-[10px] text-rose-100 font-mono truncate">
                {tagNo || 'NEW-TAG'} • {itemLabel || 'Ornament'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher (shown once user picks an option or when previewing) */}
        {mode !== 'choose' && (
          <div
            className={`flex items-center gap-1 p-2 border-b ${
              isDark ? 'border-white/10 bg-white/5' : 'border-slate-200 bg-slate-50'
            }`}
          >
            <button
              type="button"
              onClick={() => setMode('upload')}
              className={`flex-1 py-1.5 px-2 rounded-lg font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                mode === 'upload'
                  ? 'bg-[#97144d] text-white shadow-xs'
                  : isDark
                  ? 'text-slate-300 hover:bg-white/10'
                  : 'text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Image</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('capture')}
              className={`flex-1 py-1.5 px-2 rounded-lg font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                mode === 'capture'
                  ? 'bg-[#97144d] text-white shadow-xs'
                  : isDark
                  ? 'text-slate-300 hover:bg-white/10'
                  : 'text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Capture Photo</span>
            </button>
            {draftImage && (
              <button
                type="button"
                onClick={() => setMode('preview')}
                className={`flex-1 py-1.5 px-2 rounded-lg font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                  mode === 'preview'
                    ? 'bg-[#97144d] text-white shadow-xs'
                    : isDark
                    ? 'text-slate-300 hover:bg-white/10'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Full-Size View</span>
              </button>
            )}
          </div>
        )}

        {/* Body */}
        <div className="p-4 space-y-3">
          {mode === 'choose' && (
            <div className="space-y-3">
              <p className="text-[11px] opacity-80 text-center">
                Choose how you would like to attach a product picture for tag{' '}
                <strong className="font-mono text-[#d9467e]">{tagNo || 'NEW-TAG'}</strong>:
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setMode('upload')}
                  className={`p-5 rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-2 hover:border-[#97144d] transition cursor-pointer ${
                    isDark ? 'border-white/20 bg-white/[0.03] hover:bg-white/[0.06]' : 'border-slate-300 bg-slate-50 hover:bg-rose-50/40'
                  }`}
                >
                  <div className="p-2.5 rounded-full bg-[#97144d]/15 text-[#97144d]">
                    <Upload className="w-5 h-5" />
                  </div>
                  <span className="font-bold text-xs">Upload Image</span>
                  <span className="text-[10px] opacity-65 text-center">Select from files</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMode('capture')}
                  className={`p-5 rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-2 hover:border-[#97144d] transition cursor-pointer ${
                    isDark ? 'border-white/20 bg-white/[0.03] hover:bg-white/[0.06]' : 'border-slate-300 bg-slate-50 hover:bg-rose-50/40'
                  }`}
                >
                  <div className="p-2.5 rounded-full bg-amber-500/15 text-amber-500">
                    <Camera className="w-5 h-5" />
                  </div>
                  <span className="font-bold text-xs">Capture Photo</span>
                  <span className="text-[10px] opacity-65 text-center">Use webcam / camera</span>
                </button>
              </div>
            </div>
          )}

          {mode === 'upload' && (
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFileSelected(e.dataTransfer.files?.[0]);
              }}
              className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition hover:border-[#97144d] ${
                isDark ? 'border-white/20 bg-white/[0.03]' : 'border-slate-300 bg-slate-50'
              }`}
            >
              <Upload className="w-7 h-7 mx-auto mb-2 text-[#97144d]" />
              <p className="font-bold">Click to select ornament image or drop file here</p>
              <p className="text-[10.5px] opacity-70 mt-1">Supports PNG, JPG, WEBP — automatically optimized</p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileSelected(e.target.files?.[0])}
              />
            </div>
          )}

          {mode === 'capture' && (
            <div className="space-y-2.5">
              <div
                className={`relative rounded-xl overflow-hidden border aspect-video flex items-center justify-center ${
                  isDark ? 'bg-slate-950 border-white/15' : 'bg-slate-900 border-slate-300'
                }`}
              >
                {cameraActive ? (
                  <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                ) : (
                  <div className="p-4 text-center text-slate-300 space-y-2">
                    <Camera className="w-7 h-7 mx-auto text-amber-400" />
                    <p className="text-[11px]">
                      {cameraError || 'Initializing camera preview...'}
                    </p>
                  </div>
                )}
              </div>

              {cameraError && (
                <div className="flex items-start gap-1.5 p-2 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-500 text-[11px]">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{cameraError}</span>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                {cameraActive ? (
                  <button
                    type="button"
                    onClick={handleSnapWebcam}
                    className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Snap Picture</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => nativeCameraInputRef.current?.click()}
                    className="flex-1 py-2 rounded-xl bg-[#97144d] hover:bg-[#831244] text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Capture via Device Camera</span>
                  </button>
                )}
                <input
                  ref={nativeCameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => handleFileSelected(e.target.files?.[0])}
                />
              </div>
            </div>
          )}

          {mode === 'preview' && draftImage && (
            <div className="space-y-3">
              <div
                className={`rounded-xl overflow-hidden border flex items-center justify-center p-2 max-h-[68vh] ${
                  isDark ? 'border-white/15 bg-slate-950' : 'border-slate-200 bg-slate-100'
                }`}
              >
                <img src={draftImage} alt={tagNo} className="max-h-[64vh] w-auto max-w-full object-contain rounded-lg" />
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setMode('choose')}
                  className={`flex-1 py-1.5 px-2.5 rounded-lg border font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                    isDark ? 'border-white/20 hover:bg-white/10' : 'border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Replace Picture</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftImage('');
                    onDeleteImage();
                    onClose();
                  }}
                  className="py-1.5 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className={`px-4 py-2.5 border-t flex items-center justify-between ${
            isDark ? 'border-white/10 bg-white/[0.02]' : 'border-slate-200 bg-slate-50'
          }`}
        >
          {currentImageUrl ? (
            <button
              type="button"
              onClick={() => {
                onDeleteImage();
                stopCamera();
                onClose();
              }}
              className="text-rose-500 hover:underline font-bold flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove Existing Photo</span>
            </button>
          ) : (
            <span className="text-[10.5px] opacity-65">Attach product image to tag</span>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                stopCamera();
                onClose();
              }}
              className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                isDark ? 'border-white/20 hover:bg-white/10' : 'border-slate-300 hover:bg-slate-100'
              }`}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!draftImage}
              onClick={() => {
                if (!draftImage) return;
                onSaveImage(draftImage);
                stopCamera();
                onClose();
              }}
              className="px-3.5 py-1.5 rounded-lg bg-[#97144d] hover:bg-[#831244] disabled:opacity-40 text-white font-bold flex items-center gap-1 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Save Picture</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
