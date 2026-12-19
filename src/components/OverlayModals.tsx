import { ChevronRight, Grid3x3, Home, Play, RotateCcw, Settings, Star, Trophy } from 'lucide-react';
import { LEVELS } from '../game/levels';
import type { HudSnapshot } from '../game/types';

interface OverlayProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onNext: () => void;
  onLevelSelect: () => void;
  onSettings: () => void;
  onHome: () => void;
}

export function PauseModal({
  hud,
  onResume,
  onRestart,
  onLevelSelect,
  onSettings,
  onHome,
}: OverlayProps) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#04122b]/75 p-4 backdrop-blur-sm">
      <div className="animate-pop-in w-full max-w-xs rounded-2xl border border-sky-300/25 bg-[#0a2757]/95 p-6 text-center shadow-2xl">
        <h2 className="font-display text-2xl font-bold text-white">Paused</h2>
        <p className="mt-1 text-sm text-sky-100/75">
          {hud.mode === 'LEVELS' ? `Level ${hud.levelId} · ${hud.levelName}` : hud.levelName}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-sky-400 to-blue-600 px-5 py-2.5 font-display text-base font-bold text-white shadow-lg shadow-blue-950/50 transition hover:brightness-110"
          >
            <Play className="h-4 w-4 fill-white" />
            Resume
          </button>
          <button
            type="button"
            onClick={onSettings}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-sky-300/25 bg-sky-500/12 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-500/22"
          >
            <Settings className="h-4 w-4" />
            Settings & Shapes
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/8 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15"
          >
            <RotateCcw className="h-4 w-4" />
            Restart
          </button>
          {hud.mode === 'LEVELS' && (
            <button
              type="button"
              onClick={onLevelSelect}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/8 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15"
            >
              <Grid3x3 className="h-4 w-4" />
              Levels
            </button>
          )}
          <button
            type="button"
            onClick={onHome}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-5 py-2 text-sm font-medium text-sky-100/80 transition hover:bg-white/10 hover:text-white"
          >
            <Home className="h-4 w-4" />
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}

export function LevelClearModal({ hud, onRestart, onNext, onLevelSelect }: OverlayProps) {
  const hasNext = hud.levelId < LEVELS.length;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#04122b]/78 p-4 backdrop-blur-sm">
      <div className="animate-pop-in w-full max-w-sm rounded-2xl border border-amber-300/35 bg-[#0b2b5e]/95 p-6 text-center shadow-2xl">
        <p className="text-xs font-semibold tracking-wider text-amber-300">
          Level {hud.levelId} Complete
        </p>
        <h2 className="font-display mt-1 text-3xl font-extrabold text-white">
          {hud.earnedStars === 3 ? 'Brilliant!' : hud.earnedStars === 2 ? 'Great Shot!' : 'Cleared!'}
        </h2>

        {/* Animated 3 stars */}
        <div className="my-5 flex items-end justify-center gap-3">
          {[1, 2, 3].map((s) => {
            const earned = s <= hud.earnedStars;
            return (
              <div
                key={s}
                className={earned ? 'animate-star-pop' : ''}
                style={{ animationDelay: `${s * 110}ms` }}
              >
                <Star
                  className={`${s === 2 ? 'h-14 w-14 -translate-y-2' : 'h-11 w-11'} ${
                    earned
                      ? 'fill-amber-300 text-amber-400 drop-shadow-[0_0_16px_rgba(252,211,77,0.75)]'
                      : 'fill-white/10 text-white/20'
                  }`}
                />
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-center gap-6 border-y border-white/10 py-3.5">
          <div>
            <div className="text-xs font-medium text-sky-200/75">Score</div>
            <div className="font-display text-2xl font-bold text-white tabular-nums">
              {hud.score.toLocaleString()}
            </div>
          </div>
          <div className="h-8 w-px bg-white/15" />
          <div>
            <div className="text-xs font-medium text-sky-200/75">Best</div>
            <div className="font-display flex items-center justify-center gap-1 text-2xl font-bold text-amber-300 tabular-nums">
              {hud.isNewBest && <Trophy className="h-4 w-4" />}
              {hud.bestScore.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={hasNext ? onNext : onLevelSelect}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-emerald-400 to-green-600 px-5 py-3 font-display text-base font-bold text-white shadow-lg shadow-emerald-950/50 transition hover:brightness-110"
          >
            {hasNext ? 'Next Level' : 'All Levels'}
            <ChevronRight className="h-5 w-5" />
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onRestart}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/15"
            >
              <RotateCcw className="h-4 w-4" />
              Replay
            </button>
            <button
              type="button"
              onClick={onLevelSelect}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/15"
            >
              <Grid3x3 className="h-4 w-4" />
              Levels
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function GameOverModal({ hud, onRestart, onLevelSelect, onHome }: OverlayProps) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#04122b]/80 p-4 backdrop-blur-sm">
      <div className="animate-pop-in w-full max-w-sm rounded-2xl border border-rose-300/30 bg-[#0b2654]/95 p-6 text-center shadow-2xl">
        <p className="text-xs font-semibold tracking-wider text-rose-300">
          {hud.mode === 'ENDLESS' ? `Wave ${hud.endlessWave}` : `Level ${hud.levelId}`}
        </p>
        <h2 className="font-display mt-1 text-3xl font-extrabold text-white">
          {hud.mode === 'LEVELS' && hud.shotsLeft <= 0 ? 'Out of Shots' : 'Game Over'}
        </h2>
        <p className="mt-1.5 text-sm text-sky-100/75">
          {hud.mode === 'LEVELS'
            ? `${hud.bubblesRemaining} bubbles left to clear`
            : 'The bubbles reached the line'}
        </p>

        <div className="my-5 flex items-center justify-center gap-6 border-y border-white/10 py-3.5">
          <div>
            <div className="text-xs font-medium text-sky-200/75">Score</div>
            <div className="font-display text-2xl font-bold text-white tabular-nums">
              {hud.score.toLocaleString()}
            </div>
          </div>
          <div className="h-8 w-px bg-white/15" />
          <div>
            <div className="text-xs font-medium text-sky-200/75">Best</div>
            <div className="font-display flex items-center justify-center gap-1 text-2xl font-bold text-amber-300 tabular-nums">
              {hud.isNewBest && <Trophy className="h-4 w-4" />}
              {hud.bestScore.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onRestart}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-sky-400 to-blue-600 px-5 py-3 font-display text-base font-bold text-white shadow-lg shadow-blue-950/50 transition hover:brightness-110"
          >
            <RotateCcw className="h-4 w-4" />
            Play Again
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            {hud.mode === 'LEVELS' ? (
              <button
                type="button"
                onClick={onLevelSelect}
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/15"
              >
                <Grid3x3 className="h-4 w-4" />
                Levels
              </button>
            ) : (
              <button
                type="button"
                onClick={onHome}
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/15"
              >
                <Home className="h-4 w-4" />
                Menu
              </button>
            )}
            <button
              type="button"
              onClick={onHome}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/15"
            >
              <Home className="h-4 w-4" />
              Home
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
