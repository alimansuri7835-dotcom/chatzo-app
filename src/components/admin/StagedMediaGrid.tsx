import React from 'react';
import { UniversalGiftPlayer, SupportedGiftFormat } from '../common/UniversalGiftPlayer';
import { soundEngine } from '../../utils/soundEffects';
import {
  Sparkles,
  Trash2,
  Star,
  CheckCircle2,
  Upload,
  Layers,
  Image as ImageIcon,
  Play,
  RotateCcw,
} from 'lucide-react';

export interface StagedMediaFile {
  id: string;
  file: File;
  name: string;
  format: SupportedGiftFormat;
  previewUrl: string;
  size: number;
  sizeFormatted: string;
  isPrimary: boolean;
  uploadedAt: string;
}

interface StagedMediaGridProps {
  stagedFiles: StagedMediaFile[];
  onSelectPrimary: (fileId: string) => void;
  onRemove: (fileId: string) => void;
  onClearAll: () => void;
  onAddMore: () => void;
  onSetAsIcon?: (file: StagedMediaFile) => void;
  onCommitAll?: () => void;
  removeBlackBg?: boolean;
  onToggleRemoveBlackBg?: () => void;
  isCommitting?: boolean;
}

const FORMAT_BADGES: Record<string, { label: string; bg: string; text: string; border: string }> = {
  svga: { label: 'SVGA', bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
  vap: { label: 'VAP', bg: 'bg-cyan-50', text: 'text-cyan-700', border: 'border-cyan-200' },
  mp4: { label: 'MP4', bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
  pag: { label: 'PAG', bg: 'bg-pink-50', text: 'text-pink-700', border: 'border-pink-200' },
  json: { label: 'JSON', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  mov: { label: 'MOV', bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200' },
  webp: { label: 'WEBP', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  gif: { label: 'GIF', bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' },
  image: { label: 'IMAGE', bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-200' },
};

export const StagedMediaGrid: React.FC<StagedMediaGridProps> = ({
  stagedFiles,
  onSelectPrimary,
  onRemove,
  onClearAll,
  onAddMore,
  onSetAsIcon,
  onCommitAll,
  removeBlackBg = true,
  onToggleRemoveBlackBg,
  isCommitting = false,
}) => {
  if (!stagedFiles || stagedFiles.length === 0) {
    return null;
  }

  const primaryItem = stagedFiles.find((f) => f.isPrimary) || stagedFiles[0];
  const totalSizeBytes = stagedFiles.reduce((acc, cur) => acc + (cur.size || 0), 0);
  const totalSizeFormatted =
    totalSizeBytes > 1024 * 1024
      ? `${(totalSizeBytes / (1024 * 1024)).toFixed(2)} MB`
      : `${(totalSizeBytes / 1024).toFixed(1)} KB`;

  return (
    <div className="p-3.5 sm:p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-3.5 animate-in fade-in duration-200">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
        <div className="flex items-center space-x-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center shadow-sm shrink-0">
            <Layers className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-black text-[#0F172A]">Staged Media Files</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 tabular-nums">
                {stagedFiles.length} {stagedFiles.length === 1 ? 'file' : 'files'} ({totalSizeFormatted})
              </span>
            </div>
            <p className="text-[10px] text-[#64748B]">
              Live preview thumbnails generated. Click any card to set it as the primary animation.
            </p>
          </div>
        </div>

        {/* Quick Toolbar */}
        <div className="flex items-center space-x-1.5">
          {onToggleRemoveBlackBg && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onToggleRemoveBlackBg();
              }}
              className={`px-2 py-1 rounded-lg text-[9.5px] font-bold border transition flex items-center gap-1 cursor-pointer ${
                removeBlackBg
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-white text-[#64748B] border-[#E2E8F0]'
              }`}
              title="Toggle transparent background / screen blend mode"
            >
              <Sparkles className="w-3 h-3 text-emerald-600" />
              <span>Alpha Blend: {removeBlackBg ? 'ON' : 'OFF'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onAddMore();
            }}
            className="px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-50 text-[#6366F1] border border-indigo-200 text-[10px] font-bold flex items-center gap-1 transition cursor-pointer"
          >
            <Upload className="w-3 h-3" />
            <span>Add More</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClearAll();
            }}
            className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold flex items-center gap-1 transition cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
            <span>Clear All</span>
          </button>
        </div>
      </div>

      {/* Grid of Thumbnail Previews */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-96 overflow-y-auto pr-1">
        {stagedFiles.map((item) => {
          const badge = FORMAT_BADGES[item.format] || FORMAT_BADGES.image;
          const isSelected = item.isPrimary;

          return (
            <div
              key={item.id}
              onClick={() => {
                soundEngine.playClick();
                onSelectPrimary(item.id);
              }}
              className={`group relative rounded-xl p-2 transition-all cursor-pointer flex flex-col justify-between ${
                isSelected
                  ? 'bg-indigo-50/70 border-2 border-[#6366F1] shadow-md shadow-indigo-500/10'
                  : 'bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] hover:border-indigo-300'
              }`}
            >
              {/* Card Header: Format badge & Delete button */}
              <div className="flex items-center justify-between gap-1 mb-1.5">
                <span
                  className={`text-[8.5px] font-black uppercase px-1.5 py-0.5 rounded-md border ${badge.bg} ${badge.text} ${badge.border}`}
                >
                  {badge.label}
                </span>

                <div className="flex items-center space-x-1">
                  {isSelected && (
                    <span className="flex items-center gap-0.5 text-[8.5px] font-black text-indigo-700 bg-indigo-100 px-1.5 py-0.5 rounded-md border border-indigo-200">
                      <Star className="w-2.5 h-2.5 fill-[#6366F1] text-[#6366F1]" />
                      Primary
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      soundEngine.playClick();
                      onRemove(item.id);
                    }}
                    className="w-5 h-5 rounded-md bg-[#F1F5F9] hover:bg-rose-500 text-[#64748B] hover:text-white flex items-center justify-center transition cursor-pointer"
                    title="Remove this file"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>

              {/* Live Mini Preview Canvas / Player (Dark well preserved for screen-blend alpha previews) */}
              <div className="relative w-full h-28 rounded-lg overflow-hidden bg-slate-900 border border-[#E2E8F0] flex items-center justify-center">
                <UniversalGiftPlayer
                  src={item.previewUrl}
                  format={item.format}
                  loop={true}
                  muted={true}
                  volume={0}
                  removeBlackBg={removeBlackBg}
                  className="w-full h-full object-contain pointer-events-none"
                />

                {/* Hover overlay hint */}
                <div className="absolute inset-0 bg-slate-900/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <span className="text-[9px] font-bold text-white bg-slate-900/80 px-2 py-0.5 rounded-full border border-white/20 flex items-center gap-1 shadow-sm">
                    <Play className="w-2.5 h-2.5 text-amber-300 fill-amber-300" />
                    Preview
                  </span>
                </div>
              </div>

              {/* File Info */}
              <div className="mt-2 space-y-1">
                <div className="flex items-center justify-between text-[9.5px]">
                  <span
                    className="font-bold text-[#0F172A] truncate max-w-[110px]"
                    title={item.name}
                  >
                    {item.name}
                  </span>
                  <span className="text-[#64748B] font-mono text-[8.5px] shrink-0 tabular-nums">
                    {item.sizeFormatted}
                  </span>
                </div>

                {/* Actions per card */}
                <div className="flex items-center gap-1 pt-1 border-t border-[#E2E8F0]">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      soundEngine.playClick();
                      onSelectPrimary(item.id);
                    }}
                    className={`flex-1 py-1 px-1.5 rounded-lg text-[9px] font-black flex items-center justify-center gap-1 transition cursor-pointer ${
                      isSelected
                        ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white'
                        : 'bg-[#F1F5F9] hover:bg-indigo-50 text-[#475569] hover:text-[#6366F1]'
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        <span>Active</span>
                      </>
                    ) : (
                      <>
                        <Star className="w-2.5 h-2.5" />
                        <span>Set Active</span>
                      </>
                    )}
                  </button>

                  {onSetAsIcon && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        soundEngine.playClick();
                        onSetAsIcon(item);
                      }}
                      className="px-1.5 py-1 rounded-lg bg-white hover:bg-indigo-50 text-[#6366F1] border border-indigo-200 text-[8.5px] font-bold flex items-center gap-0.5 transition cursor-pointer"
                      title="Set this media as the gift icon"
                    >
                      <ImageIcon className="w-2.5 h-2.5" />
                      <span>Icon</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Commitment Toolbar & Summary */}
      <div className="p-2.5 rounded-xl bg-white border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center space-x-2">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <div className="text-[10px]">
            <span className="text-[#64748B]">Primary Animation: </span>
            <strong className="text-[#0F172A]">{primaryItem?.name}</strong>{' '}
            <span className="text-[#6366F1] font-mono uppercase">
              [{primaryItem?.format}]
            </span>
          </div>
        </div>

        {onCommitAll && (
          <button
            type="button"
            onClick={() => {
              soundEngine.playSuccess();
              onCommitAll();
            }}
            disabled={isCommitting}
            className="py-1 px-3 rounded-lg bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black text-[10px] flex items-center gap-1.5 shadow-sm transition active:scale-95 cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 className="w-3 h-3" />
            <span>Commit Staged Selection</span>
          </button>
        )}
      </div>
    </div>
  );
};
