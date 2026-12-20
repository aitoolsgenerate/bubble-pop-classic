import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Bomb,
  Flame,
  Grid3x3,
  Infinity as InfinityIcon,
  Music,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GameCanvas } from './components/GameCanvas';
import { LevelSelectModal } from './components/LevelSelectModal';
import { GameOverModal, LevelClearModal, PauseModal } from './components/OverlayModals';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SettingsModal } from './components/SettingsModal';
import { BubbleGameEngine } from './game/engine';
import { LEVELS } from './game/levels';
import { PIECE_SHAPES, type HudSnapshot, type SpecialKind } from './game/types';

export default function App() {
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [settingsFromGame, setSettingsFromGame] = useState(false);
  const engine = useMemo(() => new BubbleGameEngine((snap) => setHud(snap)), []);

  const current = hud;
  const isPlaying = current?.screen === 'PLAYING';
  const showActiveHud =
    current &&
    (current.screen === 'PLAYING' ||
      current.screen === 'PAUSED' ||
      current.screen === 'LEVEL_CLEAR' ||
      current.screen === 'GAME_OVER' ||
      (current.screen === 'SETTINGS' && settingsFromGame));

  const openSettings = (fromGame: boolean) => {
    setSettingsFromGame(fromGame);
    engine.openSettings();
  };

  const activeShapeLabel =
    PIECE_SHAPES.find((s) => s.id === current?.pieceShape)?.label ?? 'Bubbles';

  const boosters: Array<{
    id: SpecialKind;
    label: string;
    icon: typeof Bomb;
    accent: string;
    activeRing: string;
  }> = [
    {
      id: 'bomb',
      label: 'Bomb',
      icon: Bomb,
      accent: 'text-orange-300',
      activeRing: 'border-orange-300 bg-orange-500/25 shadow-[0_0_20px_rgba(251,146,60,0.45)]',
    },
    {
      id: 'rainbow',
      label: 'Rainbow',
      icon: Sparkles,
      accent: 'text-fuchsia-200',
      activeRing: 'border-fuchsia-300 bg-fuchsia-500/25 shadow-[0_0_20px_rgba(232,121,249,0.45)]',
    },
    {
      id: 'fireball',
      label: 'Fireball',
      icon: Flame,
      accent: 'text-amber-300',
      activeRing: 'border-amber-300 bg-amber-500/25 shadow-[0_0_20px_rgba(251,191,36,0.45)]',
    },
  ];

  // Progress toward 3 stars for the live bar
  const starPct = current
    ? Math.min(100, Math.round((current.score / Math.max(1, current.starScores[2])) * 100))
    : 0;

  return (
    <main className="arcade-bg relative flex h-[100dvh] w-full items-center justify-center overflow-hidden px-2 py-2 sm:px-4 sm:py-3">
      {/* Desktop Left Info Rail */}
      {showActiveHud && current && (
        <aside className="mr-6 hidden w-52 flex-col justify-between self-stretch py-4 lg:flex">
          <div>
            <button
              type="button"
              onClick={() => engine.goToTitle()}
              className="font-display text-left text-xl font-extrabold tracking-tight text-white transition hover:text-sky-200"
            >
              Bubble Pop
            </button>
            <div className="mt-1 text-xs font-medium text-sky-200/70">
              {current.mode === 'LEVELS'
                ? `Level ${current.levelId} · ${current.levelName}`
                : `Endless Mode · Wave ${current.endlessWave}`}
            </div>

            <div className="mt-6 space-y-4 border-t border-white/10 pt-5">
              <div>
                <div className="text-xs font-medium text-sky-200/65">Score</div>
                <div className="font-display text-3xl font-extrabold text-white tabular-nums">
                  {current.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-sky-200/65">Best Score</div>
                <div className="font-display text-xl font-bold text-amber-300 tabular-nums">
                  {current.bestScore.toLocaleString()}
                </div>
              </div>

              {current.mode === 'LEVELS' && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-sky-200/70">
                    <span>Stars</span>
                    <span className="tabular-nums">{starPct}%</span>
                  </div>
                  <div className="relative h-2 w-full overflow-hidden rounded-full bg-white/12">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-300 to-yellow-400 transition-all duration-200"
                      style={{ width: `${starPct}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between">
                    {[0, 1, 2].map((idx) => (
                      <Star
                        key={idx}
                        className={`h-4 w-4 ${
                          current.score >= current.starScores[idx]
                            ? 'fill-amber-300 text-amber-300'
                            : 'fill-white/10 text-white/25'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="text-xs font-medium text-sky-200/65">
                  {current.mode === 'LEVELS' ? 'Shots Remaining' : 'Next Row In'}
                </div>
                <div
                  className={`font-display text-2xl font-extrabold tabular-nums ${
                    current.mode === 'LEVELS' && current.shotsLeft <= 5
                      ? 'text-rose-300'
                      : 'text-sky-100'
                  }`}
                >
                  {current.mode === 'LEVELS'
                    ? current.shotsLeft
                    : `${Math.max(0, current.missLimit - current.missCounter)} misses`}
                </div>
              </div>

              <button
                type="button"
                onClick={() => openSettings(true)}
                className="flex min-h-[40px] w-full items-center justify-between rounded-xl border border-white/12 bg-white/6 px-3 text-xs font-semibold text-sky-100 transition hover:border-sky-300/45 hover:bg-white/12"
              >
                <span>Shape · {activeShapeLabel}</span>
                <Settings className="h-3.5 w-3.5 text-sky-200" />
              </button>
            </div>
          </div>

          <div className="space-y-2 border-t border-white/10 pt-4 text-xs text-sky-200/65">
            <div className="flex items-center justify-between">
              <span>Aim & Shoot</span>
              <span className="font-medium text-sky-100">Mouse / Touch</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Swap Orb</span>
              <span className="font-medium text-sky-100">Space / Right-Click</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Boosters</span>
              <span className="font-medium text-sky-100">1 · 2 · 3</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Pause</span>
              <span className="font-medium text-sky-100">P / Esc</span>
            </div>
          </div>
        </aside>
      )}

      {/* Center Playfield Bezel */}
      <section className="relative flex h-full max-h-[820px] flex-col items-center justify-center">
        {/* Compact Top HUD Strip */}
        {showActiveHud && current && (
          <header className="mb-2 flex w-full max-w-[560px] items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-3 lg:hidden">
              <div>
                <div className="text-[11px] font-medium leading-none text-sky-200/70">Score</div>
                <div className="font-display text-lg font-extrabold leading-tight text-white tabular-nums">
                  {current.score.toLocaleString()}
                </div>
              </div>
              <div className="h-6 w-px bg-white/15" />
              <div>
                <div className="text-[11px] font-medium leading-none text-sky-200/70">
                  {current.mode === 'LEVELS'
                    ? `Lv.${current.levelId}`
                    : `Wave ${current.endlessWave}`}
                </div>
                <div
                  className={`font-display text-lg font-extrabold leading-tight tabular-nums ${
                    current.mode === 'LEVELS' && current.shotsLeft <= 5
                      ? 'text-rose-300'
                      : 'text-amber-300'
                  }`}
                >
                  {current.mode === 'LEVELS'
                    ? `${current.shotsLeft} shots`
                    : `${Math.max(0, current.missLimit - current.missCounter)} left`}
                </div>
              </div>
            </div>

            <div className="hidden items-center gap-2 text-sm font-medium text-sky-100/80 lg:flex">
              <span>{current.bubblesRemaining} remaining</span>
              {current.combo >= 2 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-display font-bold text-amber-300 tabular-nums">
                    ×{current.combo} Combo
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => engine.toggleMusic()}
                aria-label={current.musicEnabled ? 'Mute music' : 'Enable music'}
                title={current.musicEnabled ? 'Music On' : 'Music Off'}
                className={`flex h-9 w-9 items-center justify-center rounded-lg border transition ${
                  current.musicEnabled
                    ? 'border-sky-300/45 bg-sky-400/20 text-sky-100'
                    : 'border-white/12 bg-white/6 text-white/45 hover:bg-white/12'
                }`}
              >
                <Music className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => engine.toggleSound()}
                aria-label={current.soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
                title={current.soundEnabled ? 'SFX On' : 'SFX Off'}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-white/6 text-sky-100/85 transition hover:bg-white/12"
              >
                {current.soundEnabled ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4 text-rose-300" />
                )}
              </button>
              <button
                type="button"
                onClick={() => openSettings(true)}
                aria-label="Open settings"
                title="Settings & Shapes"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-white/6 text-sky-100/85 transition hover:bg-white/12"
              >
                <Settings className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => engine.restart()}
                aria-label="Restart level"
                title="Restart (R)"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-white/6 text-sky-100/85 transition hover:bg-white/12"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => engine.togglePause()}
                aria-label="Pause game"
                title="Pause (P)"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-white/6 text-sky-100/85 transition hover:bg-white/12"
              >
                <Pause className="h-4 w-4" />
              </button>
            </div>
          </header>
        )}

        {/* Arcade Playfield Frame preserving exact 528:740 aspect ratio */}
        <div
          className="relative overflow-hidden rounded-2xl border-2 border-sky-300/35 bg-[#07224d] shadow-[0_24px_70px_rgba(2,10,28,0.75)]"
          style={{
            aspectRatio: '528 / 740',
            height: showActiveHud ? 'calc(100% - 108px)' : 'calc(100% - 8px)',
            maxHeight: '740px',
            maxWidth: '94vw',
          }}
        >
          <GameCanvas engine={engine} interactive={Boolean(isPlaying)} />

          {/* Title Screen Overlay on top of live animated mosaic */}
          {current?.screen === 'TITLE_MENU' && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-between bg-gradient-to-b from-[#061d45]/25 via-[#051a3f]/55 to-[#041430]/95 p-5 pb-8 text-center">
              {/* Quick top bar: Install (when eligible) + Music & Settings */}
              <div className="flex w-full items-center justify-between gap-2">
                <div>
                  <PWAInstallButton variant="compact" />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => engine.toggleMusic()}
                    aria-label={current.musicEnabled ? 'Mute music' : 'Enable music'}
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border backdrop-blur-sm transition ${
                      current.musicEnabled
                        ? 'border-sky-300/50 bg-[#0b2f69]/80 text-sky-100 hover:bg-[#13428e]'
                        : 'border-white/15 bg-[#061c42]/70 text-white/45 hover:text-white'
                    }`}
                  >
                    <Music className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openSettings(false)}
                    aria-label="Open settings"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-200/35 bg-[#0b2f69]/80 text-sky-100 backdrop-blur-sm transition hover:bg-[#13428e]"
                  >
                    <Settings className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="animate-pop-in flex w-full max-w-xs flex-col items-center">
                <h1
                  className="font-display text-5xl font-extrabold leading-[1.02] tracking-tight text-white drop-shadow-[0_6px_18px_rgba(2,12,34,0.85)]"
                  style={{ textWrap: 'balance' }}
                >
                  Bubble Pop Classic
                </h1>
                <p className="mt-2.5 text-sm font-medium text-sky-100/85">
                  Aim, bounce off the walls, and clear 18 handcrafted puzzles.
                </p>

                <button
                  type="button"
                  onClick={() => engine.startLevel(Math.min(LEVELS.length, current.unlockedLevel))}
                  className="mt-6 flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 px-8 py-3.5 font-display text-xl font-extrabold text-[#3b1500] shadow-[0_8px_28px_rgba(245,158,11,0.45)] transition hover:scale-[1.02] hover:brightness-105 active:scale-[0.98]"
                >
                  <Play className="h-6 w-6 fill-[#3b1500]" />
                  Play
                </button>

                <div className="mt-3 grid w-full grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => engine.openLevelSelect()}
                    className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-sky-200/30 bg-[#0f3a7a]/85 px-4 py-2.5 font-display text-sm font-bold text-white transition hover:bg-[#184f9e] whitespace-nowrap"
                  >
                    <Grid3x3 className="h-4 w-4 text-sky-200" />
                    Levels
                  </button>
                  <button
                    type="button"
                    onClick={() => engine.startEndless()}
                    className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-sky-200/30 bg-[#0f3a7a]/85 px-4 py-2.5 font-display text-sm font-bold text-white transition hover:bg-[#184f9e] whitespace-nowrap"
                  >
                    <InfinityIcon className="h-4 w-4 text-emerald-300" />
                    Endless
                  </button>
                </div>

                <div className="mt-5 flex items-center gap-3 text-xs font-medium text-sky-100/80 tabular-nums">
                  <span>
                    Stars: {current.totalStars}/{LEVELS.length * 3}
                  </span>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => openSettings(false)}
                    className="transition hover:text-white"
                  >
                    Shape: {activeShapeLabel}
                  </button>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => engine.toggleMusic()}
                    className="transition hover:text-white"
                  >
                    Music: {current.musicEnabled ? 'On' : 'Off'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Modals */}
          {current?.screen === 'LEVEL_SELECT' && (
            <LevelSelectModal
              unlockedLevel={current.unlockedLevel}
              levelStars={current.levelStars}
              totalStars={current.totalStars}
              onSelect={(id) => engine.startLevel(id)}
              onBack={() => engine.goToTitle()}
            />
          )}

          {current?.screen === 'PAUSED' && (
            <PauseModal
              hud={current}
              onResume={() => engine.togglePause()}
              onRestart={() => engine.restart()}
              onNext={() => engine.nextLevel()}
              onLevelSelect={() => engine.openLevelSelect()}
              onSettings={() => openSettings(true)}
              onHome={() => engine.goToTitle()}
            />
          )}

          {current?.screen === 'SETTINGS' && (
            <SettingsModal
              hud={current}
              onClose={() => engine.closeSettings()}
              onToggleMusic={() => engine.toggleMusic()}
              onMusicVolume={(v) => engine.setMusicVolume(v)}
              onToggleSound={() => engine.toggleSound()}
              onSfxVolume={(v) => engine.setSfxVolume(v)}
              onSelectShape={(shape) => engine.setPieceShape(shape)}
              onToggleColorAssist={() => engine.toggleColorAssist()}
              onResetProgress={() => engine.resetProgress()}
            />
          )}

          {current?.screen === 'LEVEL_CLEAR' && (
            <LevelClearModal
              hud={current}
              onResume={() => engine.togglePause()}
              onRestart={() => engine.restart()}
              onNext={() => engine.nextLevel()}
              onLevelSelect={() => engine.openLevelSelect()}
              onSettings={() => openSettings(true)}
              onHome={() => engine.goToTitle()}
            />
          )}

          {current?.screen === 'GAME_OVER' && (
            <GameOverModal
              hud={current}
              onResume={() => engine.togglePause()}
              onRestart={() => engine.restart()}
              onNext={() => engine.nextLevel()}
              onLevelSelect={() => engine.openLevelSelect()}
              onSettings={() => openSettings(true)}
              onHome={() => engine.goToTitle()}
            />
          )}
        </div>

        {/* Bottom Power-Up & Swap Action Bar */}
        {showActiveHud && current && (
          <footer className="mt-2 flex w-full max-w-[540px] items-center justify-center gap-2 px-1">
            {boosters.map((b) => {
              const Icon = b.icon;
              const count = current.boosters[b.id];
              const isActive = current.activeBooster === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  disabled={count <= 0 && !isActive}
                  onClick={() => engine.toggleBooster(b.id)}
                  className={`flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition duration-150 whitespace-nowrap ${
                    isActive
                      ? `${b.activeRing} text-white scale-[1.03]`
                      : count > 0
                        ? 'border-white/15 bg-[#0a2b61]/85 text-white hover:border-sky-300/50 hover:bg-[#113d82]'
                        : 'cursor-not-allowed border-white/8 bg-white/[0.03] text-white/35'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${count > 0 || isActive ? b.accent : 'text-white/30'}`}
                  />
                  <span className="hidden sm:inline">{b.label}</span>
                  <span className="font-display text-sm font-bold tabular-nums">{count}</span>
                </button>
              );
            })}

            <button
              type="button"
              disabled={!current.canSwap}
              onClick={() => engine.swapBubbles()}
              title="Swap Bubble (Space)"
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-sky-300/30 bg-[#0e397a]/90 px-4 py-2 text-sm font-semibold text-sky-100 transition hover:bg-[#164b9c] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0"
            >
              <ArrowLeftRight className="h-4 w-4" />
              <span className="hidden sm:inline">Swap</span>
            </button>
          </footer>
        )}
      </section>
      <OfflineIndicator />
    </main>
  );
}
