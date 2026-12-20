import { useEffect, useRef, useState } from 'react';
import { Eye, Music, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { drawGlossyBubble } from '../game/renderer';
import {
  PIECE_SHAPES,
  type BubbleColorId,
  type HudSnapshot,
  type PieceShape,
} from '../game/types';

interface SettingsModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onToggleMusic: () => void;
  onMusicVolume: (vol: number) => void;
  onToggleSound: () => void;
  onSfxVolume: (vol: number) => void;
  onSelectShape: (shape: PieceShape) => void;
  onToggleColorAssist: () => void;
  onResetProgress: () => void;
}

const PREVIEW_COLOR: Record<PieceShape, BubbleColorId> = {
  bubble: 'blue',
  ball: 'red',
  triangle: 'green',
  star: 'yellow',
  box: 'purple',
};

function ShapePreviewCanvas({
  shape,
  colorAssist,
}: {
  shape: PieceShape;
  colorAssist: boolean;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 48;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    drawGlossyBubble(ctx, size / 2, size / 2, 16.5, PREVIEW_COLOR[shape], {
      shape,
      colorAssist,
      shadow: true,
    });
  }, [shape, colorAssist]);

  return <canvas ref={ref} className="h-12 w-12" aria-hidden="true" />;
}

export function SettingsModal({
  hud,
  onClose,
  onToggleMusic,
  onMusicVolume,
  onToggleSound,
  onSfxVolume,
  onSelectShape,
  onToggleColorAssist,
  onResetProgress,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#04122b]/82 p-3 backdrop-blur-md">
      <div className="animate-pop-in flex max-h-[92%] w-full max-w-sm flex-col overflow-hidden rounded-2xl border border-sky-300/30 bg-[#092450]/95 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <h2 className="font-display text-xl font-bold text-white">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-white/8 text-sky-100 transition hover:bg-white/18"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="levels-scroll space-y-5 overflow-y-auto px-5 py-4">
          {/* Audio section */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold tracking-wide text-sky-200/75">
              Audio
            </h3>

            {/* Background Music */}
            <div className="space-y-2 rounded-xl border border-white/10 bg-[#061a3b]/75 p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Music className={`h-4 w-4 ${hud.musicEnabled ? 'text-sky-300' : 'text-white/40'}`} />
                  <span>Music</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={hud.musicEnabled}
                  onClick={onToggleMusic}
                  className={`relative h-7 w-12 rounded-full transition-colors duration-150 ${
                    hud.musicEnabled ? 'bg-sky-400' : 'bg-white/18'
                  }`}
                >
                  <span
                    className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white shadow transition-transform duration-150 ${
                      hud.musicEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  aria-label="Music volume"
                  value={hud.musicEnabled ? Math.round(hud.musicVolume * 100) : 0}
                  onChange={(e) => onMusicVolume(Number(e.target.value) / 100)}
                  className="h-2 flex-1 cursor-pointer appearance-none rounded-full bg-white/15 accent-sky-400"
                />
                <span className="w-9 text-right text-xs font-semibold text-sky-100/85 tabular-nums">
                  {hud.musicEnabled ? Math.round(hud.musicVolume * 100) : 0}%
                </span>
              </div>
            </div>

            {/* Sound Effects */}
            <div className="space-y-2 rounded-xl border border-white/10 bg-[#061a3b]/75 p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  {hud.soundEnabled ? (
                    <Volume2 className="h-4 w-4 text-emerald-300" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-rose-300" />
                  )}
                  <span>Sound Effects</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={hud.soundEnabled}
                  onClick={onToggleSound}
                  className={`relative h-7 w-12 rounded-full transition-colors duration-150 ${
                    hud.soundEnabled ? 'bg-emerald-400' : 'bg-white/18'
                  }`}
                >
                  <span
                    className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white shadow transition-transform duration-150 ${
                      hud.soundEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  aria-label="Sound effects volume"
                  value={hud.soundEnabled ? Math.round(hud.sfxVolume * 100) : 0}
                  onChange={(e) => onSfxVolume(Number(e.target.value) / 100)}
                  className="h-2 flex-1 cursor-pointer appearance-none rounded-full bg-white/15 accent-emerald-400"
                />
                <span className="w-9 text-right text-xs font-semibold text-sky-100/85 tabular-nums">
                  {hud.soundEnabled ? Math.round(hud.sfxVolume * 100) : 0}%
                </span>
              </div>
            </div>
          </div>

          {/* Shapes section */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold tracking-wide text-sky-200/75">
              Piece Shape
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {PIECE_SHAPES.map((item) => {
                const active = hud.pieceShape === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectShape(item.id)}
                    className={`flex flex-col items-center justify-center rounded-xl border p-2 transition duration-150 ${
                      active
                        ? 'border-amber-300 bg-amber-400/20 shadow-[0_0_16px_rgba(251,191,36,0.3)]'
                        : 'border-white/12 bg-[#061a3b]/70 hover:border-sky-300/45 hover:bg-[#0e326a]'
                    }`}
                  >
                    <ShapePreviewCanvas shape={item.id} colorAssist={hud.colorAssist} />
                    <span
                      className={`mt-0.5 text-xs font-semibold whitespace-nowrap ${
                        active ? 'text-amber-200' : 'text-sky-100/85'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Accessibility & Reset */}
          <div className="space-y-2.5 border-t border-white/10 pt-4">
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#061a3b]/75 px-3 py-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Eye className="h-4 w-4 text-sky-300" />
                <span>Symbol Assist</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={hud.colorAssist}
                onClick={onToggleColorAssist}
                className={`relative h-7 w-12 rounded-full transition-colors duration-150 ${
                  hud.colorAssist ? 'bg-sky-400' : 'bg-white/18'
                }`}
              >
                <span
                  className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white shadow transition-transform duration-150 ${
                    hud.colorAssist ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <PWAInstallButton variant="settings" />

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-rose-300/20 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Saved Progress
              </button>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-300/35 bg-rose-950/50 px-3 py-2">
                <span className="text-xs font-medium text-rose-100">Clear scores & stars?</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-lg bg-white/12 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetProgress();
                      setConfirmReset(false);
                    }}
                    className="rounded-lg bg-rose-500 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-400"
                  >
                    Reset
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Done Button */}
        <div className="border-t border-white/10 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-gradient-to-b from-sky-400 to-blue-600 px-5 py-2.5 font-display text-base font-bold text-white shadow-lg shadow-blue-950/50 transition hover:brightness-110"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
