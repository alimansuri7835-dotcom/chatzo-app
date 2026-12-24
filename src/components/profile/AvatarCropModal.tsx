import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Move,
  RotateCcw,
  RotateCw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';

interface AvatarCropModalProps {
  isOpen: boolean;
  imageSrc: string | null;
  onCancel: () => void;
  onConfirm: (croppedDataUrl: string) => void;
  outputSize?: number;
  title?: string;
}

const CROP_VIEW_SIZE = 272;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.15;

export const AvatarCropModal: React.FC<AvatarCropModalProps> = ({
  isOpen,
  imageSrc,
  onCancel,
  onConfirm,
  outputSize = 320,
  title = 'Adjust Profile Photo',
}) => {
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });

  const touchPinchRef = useRef<{
    active: boolean;
    startDistance: number;
    startZoom: number;
  }>({
    active: false,
    startDistance: 0,
    startZoom: 1,
  });

  // Load selected image fresh whenever modal opens with a new source
  useEffect(() => {
    if (!isOpen || !imageSrc) {
      setImgEl(null);
      setNaturalSize(null);
      setLoadError(false);
      return;
    }

    let cancelled = false;
    setLoadError(false);
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });

    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const w = img.naturalWidth || img.width || 1;
      const h = img.naturalHeight || img.height || 1;
      setImgEl(img);
      setNaturalSize({ w, h });
    };
    img.onerror = () => {
      if (cancelled) return;
      setLoadError(true);
    };
    img.src = imageSrc;

    return () => {
      cancelled = true;
    };
  }, [isOpen, imageSrc]);

  // Compute effective rotated dimensions & zoom limits
  const metrics = useMemo(() => {
    if (!naturalSize) {
      return {
        effW: 1,
        effH: 1,
        baseCoverScale: 1,
        baseContainScale: 1,
        minZoom: 0.5,
      };
    }
    const isQuarterTurn = rotation % 180 !== 0;
    const effW = isQuarterTurn ? naturalSize.h : naturalSize.w;
    const effH = isQuarterTurn ? naturalSize.w : naturalSize.h;
    const baseCoverScale = Math.max(CROP_VIEW_SIZE / effW, CROP_VIEW_SIZE / effH);
    const baseContainScale = Math.min(CROP_VIEW_SIZE / effW, CROP_VIEW_SIZE / effH);
    // Allow zooming out far enough to fit the entire photo inside the circle
    const fitRatio = baseContainScale / baseCoverScale;
    const minZoom = Math.max(0.25, Math.min(0.6, Number((fitRatio * 0.95).toFixed(2))));

    return {
      effW,
      effH,
      baseCoverScale,
      baseContainScale,
      minZoom,
    };
  }, [naturalSize, rotation]);

  const clampZoom = useCallback(
    (value: number) => Math.max(metrics.minZoom, Math.min(MAX_ZOOM, value)),
    [metrics.minZoom]
  );

  // Clamp pan offset so zoomed-in images always fill the circle seamlessly,
  // while zoomed-out images can still be freely positioned inside the circle.
  const clampOffset = useCallback(
    (x: number, y: number, targetZoom: number) => {
      if (!naturalSize) return { x: 0, y: 0 };
      const scaledW = metrics.effW * metrics.baseCoverScale * targetZoom;
      const scaledH = metrics.effH * metrics.baseCoverScale * targetZoom;

      const maxPanX =
        scaledW >= CROP_VIEW_SIZE
          ? (scaledW - CROP_VIEW_SIZE) / 2
          : (CROP_VIEW_SIZE - scaledW) / 2;
      const maxPanY =
        scaledH >= CROP_VIEW_SIZE
          ? (scaledH - CROP_VIEW_SIZE) / 2
          : (CROP_VIEW_SIZE - scaledH) / 2;

      return {
        x: Math.max(-maxPanX, Math.min(maxPanX, x)),
        y: Math.max(-maxPanY, Math.min(maxPanY, y)),
      };
    },
    [metrics.baseCoverScale, metrics.effH, metrics.effW, naturalSize]
  );

  // Re-clamp offset whenever zoom or rotation changes
  useEffect(() => {
    setOffset((prev) => clampOffset(prev.x, prev.y, zoom));
  }, [zoom, rotation, clampOffset]);

  // Attach non-passive wheel listener for smooth desktop zoom
  useEffect(() => {
    if (!isOpen) return;
    const el = stageRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.1 : -0.1;
      setZoom((prev) => Number(clampZoom(prev + delta).toFixed(3)));
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [isOpen, clampZoom]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return; // Handled by touch listeners below for pinch + drag
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    if (!dragStateRef.current.active || dragStateRef.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;
    setOffset(clampOffset(dragStateRef.current.originX + dx, dragStateRef.current.originY + dy, zoom));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    if (dragStateRef.current.pointerId === e.pointerId) {
      dragStateRef.current.active = false;
      dragStateRef.current.pointerId = null;
      setIsDragging(false);
    }
  };

  const getTouchDistance = (t1: React.Touch, t2: React.Touch) => {
    const dx = t1.clientX - t2.clientX;
    const dy = t1.clientY - t2.clientY;
    return Math.hypot(dx, dy);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      dragStateRef.current.active = false;
      touchPinchRef.current = {
        active: true,
        startDistance: getTouchDistance(e.touches[0], e.touches[1]) || 1,
        startZoom: zoom,
      };
      setIsDragging(true);
    } else if (e.touches.length === 1) {
      touchPinchRef.current.active = false;
      dragStateRef.current = {
        active: true,
        pointerId: null,
        startX: e.touches[0].clientX,
        startY: e.touches[0].clientY,
        originX: offset.x,
        originY: offset.y,
      };
      setIsDragging(true);
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && touchPinchRef.current.active) {
      const dist = getTouchDistance(e.touches[0], e.touches[1]);
      const ratio = dist / touchPinchRef.current.startDistance;
      setZoom(Number(clampZoom(touchPinchRef.current.startZoom * ratio).toFixed(3)));
    } else if (e.touches.length === 1 && dragStateRef.current.active) {
      const dx = e.touches[0].clientX - dragStateRef.current.startX;
      const dy = e.touches[0].clientY - dragStateRef.current.startY;
      setOffset(
        clampOffset(dragStateRef.current.originX + dx, dragStateRef.current.originY + dy, zoom)
      );
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 0) {
      dragStateRef.current.active = false;
      touchPinchRef.current.active = false;
      setIsDragging(false);
    } else if (e.touches.length === 1) {
      // Smoothly transition from pinch back to single-finger drag
      touchPinchRef.current.active = false;
      dragStateRef.current = {
        active: true,
        pointerId: null,
        startX: e.touches[0].clientX,
        startY: e.touches[0].clientY,
        originX: offset.x,
        originY: offset.y,
      };
    }
  };

  const handleZoomOut = () => {
    soundEngine.playClick();
    setZoom((prev) => Number(clampZoom(prev - ZOOM_STEP).toFixed(2)));
  };

  const handleZoomIn = () => {
    soundEngine.playClick();
    setZoom((prev) => Number(clampZoom(prev + ZOOM_STEP).toFixed(2)));
  };

  const handleRotate = () => {
    soundEngine.playClick();
    setRotation((prev) => (prev + 90) % 360);
    setOffset({ x: 0, y: 0 });
  };

  const handleReset = () => {
    soundEngine.playClick();
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  };

  const handleFitFull = () => {
    soundEngine.playClick();
    const fitZoom = clampZoom(metrics.baseContainScale / metrics.baseCoverScale);
    setZoom(Number(fitZoom.toFixed(2)));
    setOffset({ x: 0, y: 0 });
  };

  const handleApplyCrop = () => {
    if (!imgEl || !naturalSize) {
      if (imageSrc) onConfirm(imageSrc);
      return;
    }

    setIsProcessing(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = outputSize;
      canvas.height = outputSize;
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        onConfirm(imageSrc || '');
        return;
      }

      const ratio = outputSize / CROP_VIEW_SIZE;
      const scaledW = metrics.effW * metrics.baseCoverScale * zoom;
      const scaledH = metrics.effH * metrics.baseCoverScale * zoom;
      const needsBackdrop = scaledW < CROP_VIEW_SIZE - 0.5 || scaledH < CROP_VIEW_SIZE - 0.5;

      // Neutral base fill
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, outputSize, outputSize);

      // Soft blurred image backdrop if user zoomed out beyond edges
      if (needsBackdrop) {
        ctx.save();
        try {
          ctx.filter = 'blur(18px) brightness(0.65)';
        } catch {}
        ctx.translate(outputSize / 2, outputSize / 2);
        ctx.rotate((rotation * Math.PI) / 180);
        const bgScale = metrics.baseCoverScale * ratio * 1.15;
        ctx.scale(bgScale, bgScale);
        ctx.drawImage(imgEl, -naturalSize.w / 2, -naturalSize.h / 2, naturalSize.w, naturalSize.h);
        ctx.restore();
      }

      // Draw foreground image matching exact live preview transform
      ctx.save();
      ctx.translate(outputSize / 2 + offset.x * ratio, outputSize / 2 + offset.y * ratio);
      ctx.rotate((rotation * Math.PI) / 180);
      const fgScale = metrics.baseCoverScale * zoom * ratio;
      ctx.scale(fgScale, fgScale);
      ctx.drawImage(imgEl, -naturalSize.w / 2, -naturalSize.h / 2, naturalSize.w, naturalSize.h);
      ctx.restore();

      const croppedDataUrl = canvas.toDataURL('image/jpeg', 0.85);
      soundEngine.playSuccess();
      onConfirm(croppedDataUrl);
    } catch {
      onConfirm(imageSrc || '');
    } finally {
      setIsProcessing(false);
    }
  };

  if (!isOpen || !imageSrc || typeof document === 'undefined') return null;

  const isZoomedOutBelowCover =
    naturalSize !== null &&
    (metrics.effW * metrics.baseCoverScale * zoom < CROP_VIEW_SIZE - 0.5 ||
      metrics.effH * metrics.baseCoverScale * zoom < CROP_VIEW_SIZE - 0.5);

  const previewTransform = `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) rotate(${rotation}deg) scale(${
    metrics.baseCoverScale * zoom
  })`;

  const backdropTransform = `translate(-50%, -50%) rotate(${rotation}deg) scale(${
    metrics.baseCoverScale * 1.15
  })`;

  const zoomPercent = Math.round(zoom * 100);

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-xs p-0 sm:p-4"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm bg-white border border-slate-200 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[94vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3.5 bg-white border-b border-slate-100 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onCancel();
            }}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center active:scale-95 transition cursor-pointer"
            aria-label="Cancel crop"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="text-center">
            <h3 className="text-sm font-black text-slate-900">{title}</h3>
            <p className="text-[10px] font-medium text-slate-500">
              Zoom in/out &amp; drag to frame your DP
            </p>
          </div>

          <button
            type="button"
            onClick={handleApplyCrop}
            disabled={isProcessing || (!naturalSize && !loadError)}
            className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-xs font-bold shadow-md shadow-indigo-500/25 hover:brightness-110 active:scale-95 transition flex items-center gap-1 disabled:opacity-50 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>{isProcessing ? 'Saving...' : 'Set DP'}</span>
          </button>
        </div>

        {/* Interactive Crop Area */}
        <div className="bg-slate-950 px-4 py-5 flex flex-col items-center justify-center">
          <div
            ref={stageRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={handleTouchEnd}
            style={{ width: CROP_VIEW_SIZE, height: CROP_VIEW_SIZE }}
            className={`relative overflow-hidden rounded-2xl bg-slate-900 select-none touch-none ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            {loadError ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 text-slate-300 text-xs">
                <span>Could not load preview for cropping.</span>
                <span className="text-[10px] text-slate-400 mt-1">
                  Tap &ldquo;Set DP&rdquo; to apply the photo directly.
                </span>
              </div>
            ) : !naturalSize ? (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-7 h-7 border-2 border-white/30 border-t-indigo-400 rounded-full animate-spin" />
              </div>
            ) : (
              <>
                {/* Blurred backdrop shown when user zooms out beyond cover edges */}
                {isZoomedOutBelowCover && (
                  <img
                    src={imageSrc}
                    alt=""
                    draggable={false}
                    aria-hidden="true"
                    style={{
                      width: naturalSize.w,
                      height: naturalSize.h,
                      maxWidth: 'none',
                      maxHeight: 'none',
                      transform: backdropTransform,
                      filter: 'blur(16px) brightness(0.65)',
                    }}
                    className="absolute top-1/2 left-1/2 pointer-events-none select-none"
                  />
                )}

                {/* Main Adjustable Image */}
                <img
                  src={imageSrc}
                  alt="Adjust profile photo"
                  draggable={false}
                  style={{
                    width: naturalSize.w,
                    height: naturalSize.h,
                    maxWidth: 'none',
                    maxHeight: 'none',
                    transform: previewTransform,
                  }}
                  className="absolute top-1/2 left-1/2 pointer-events-none select-none will-change-transform"
                />
              </>
            )}

            {/* Circular DP Mask Overlay */}
            <div
              className="absolute inset-0 pointer-events-none rounded-full"
              style={{
                boxShadow: '0 0 0 999px rgba(15, 23, 42, 0.58)',
                border: '2px solid rgba(255, 255, 255, 0.92)',
              }}
            />

            {/* Subtle alignment guide while dragging */}
            {isDragging && (
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-0 bottom-0 left-1/3 w-px bg-white/25" />
                <div className="absolute top-0 bottom-0 left-2/3 w-px bg-white/25" />
                <div className="absolute left-0 right-0 top-1/3 h-px bg-white/25" />
                <div className="absolute left-0 right-0 top-2/3 h-px bg-white/25" />
              </div>
            )}
          </div>

          <div className="mt-3 flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
            <Move className="w-3.5 h-3.5 text-indigo-400" />
            <span>Drag to reposition &bull; Pinch or slide to zoom</span>
          </div>
        </div>

        {/* Zoom & Utility Controls */}
        <div className="px-4 py-4 bg-slate-50 border-t border-slate-200 space-y-3.5">
          {/* Zoom Slider Row */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700">Zoom</span>
              <span className="font-mono font-bold text-indigo-600 tabular-nums">
                {zoomPercent}%
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={zoom <= metrics.minZoom + 0.001}
                className="w-8 h-8 rounded-full bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 flex items-center justify-center active:scale-95 transition shrink-0 cursor-pointer"
                aria-label="Zoom out"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>

              <input
                type="range"
                min={metrics.minZoom}
                max={MAX_ZOOM}
                step={0.01}
                value={zoom}
                onChange={(e) => setZoom(clampZoom(parseFloat(e.target.value)))}
                className="flex-1 h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-[#6366F1]"
                aria-label="Zoom level"
              />

              <button
                type="button"
                onClick={handleZoomIn}
                disabled={zoom >= MAX_ZOOM - 0.001}
                className="w-8 h-8 rounded-full bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 flex items-center justify-center active:scale-95 transition shrink-0 cursor-pointer"
                aria-label="Zoom in"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleFitFull}
              className="py-2 px-2 rounded-xl bg-white border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 flex items-center justify-center gap-1 active:scale-95 transition cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
              <span>Fit Full</span>
            </button>

            <button
              type="button"
              onClick={handleRotate}
              className="py-2 px-2 rounded-xl bg-white border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 flex items-center justify-center gap-1 active:scale-95 transition cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Rotate</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="py-2 px-2 rounded-xl bg-white border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-slate-100 flex items-center justify-center gap-1 active:scale-95 transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
