import { ArrowLeft, Lock, Star } from 'lucide-react';
import { LEVELS, parseGridRows } from '../game/levels';
import { BUBBLE_COLORS, getColsForRow } from '../game/types';

interface LevelSelectModalProps {
  unlockedLevel: number;
  levelStars: Record<number, number>;
  totalStars: number;
  onSelect: (levelId: number) => void;
  onBack: () => void;
}

function LevelMiniPreview({ rows }: { rows: string[] }) {
  const dots = parseGridRows(rows);
  const w = 110;
  const maxRows = Math.max(6, rows.length);
  const r = 4.3;
  const rowH = r * Math.sqrt(3);
  const h = Math.ceil(maxRows * rowH + 10);

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-14 w-full" aria-hidden="true">
      {dots.map((d, idx) => {
        const cols = getColsForRow(d.row);
        const offsetX = d.row % 2 === 1 ? r : 0;
        const cx = 6 + d.col * (r * 2) + r + offsetX;
        const cy = 6 + d.row * rowH + r;
        if (cols < 1 || cx > w - 2) return null;
        return (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={r - 0.3}
            fill={BUBBLE_COLORS[d.color].base}
            stroke="rgba(255,255,255,0.28)"
            strokeWidth={0.5}
          />
        );
      })}
    </svg>
  );
}

export function LevelSelectModal({
  unlockedLevel,
  levelStars,
  totalStars,
  onSelect,
  onBack,
}: LevelSelectModalProps) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#04122b]/82 p-4 backdrop-blur-md">
      <div className="animate-pop-in flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-sky-300/25 bg-[#092450]/95 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <button
            type="button"
            onClick={onBack}
            className="flex min-h-[40px] items-center gap-2 rounded-lg px-3 text-sm font-medium text-sky-100 transition hover:bg-white/10 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <h2 className="font-display text-xl font-bold tracking-tight text-white">
            Select Level
          </h2>
          <div className="flex items-center gap-1.5 text-sm font-semibold text-amber-300 tabular-nums whitespace-nowrap shrink-0">
            <Star className="h-4 w-4 fill-amber-300 text-amber-300" />
            <span>
              {totalStars}/{LEVELS.length * 3}
            </span>
          </div>
        </div>

        <div className="levels-scroll grid grid-cols-2 gap-3 overflow-y-auto p-5 sm:grid-cols-3">
          {LEVELS.map((lvl) => {
            const locked = lvl.id > unlockedLevel;
            const stars = levelStars[lvl.id] ?? 0;

            return (
              <button
                key={lvl.id}
                type="button"
                disabled={locked}
                onClick={() => onSelect(lvl.id)}
                className={`group flex flex-col items-center rounded-xl border p-3 text-left transition duration-150 ${
                  locked
                    ? 'cursor-not-allowed border-white/8 bg-white/[0.03] opacity-55'
                    : 'border-sky-300/25 bg-[#0e3470]/70 hover:-translate-y-0.5 hover:border-sky-300/60 hover:bg-[#154590]'
                }`}
              >
                <div className="mb-1.5 flex w-full items-center justify-between">
                  <span className="font-display text-sm font-bold text-white tabular-nums">
                    Level {lvl.id}
                  </span>
                  {locked ? (
                    <Lock className="h-3.5 w-3.5 text-sky-200/70" />
                  ) : (
                    <div className="flex items-center gap-0.5" aria-label={`${stars} of 3 stars`}>
                      {[1, 2, 3].map((s) => (
                        <Star
                          key={s}
                          className={`h-3.5 w-3.5 ${
                            s <= stars
                              ? 'fill-amber-300 text-amber-300'
                              : 'fill-white/10 text-white/25'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex w-full items-center justify-center rounded-lg bg-[#051a3d]/70 px-1.5 py-2">
                  <LevelMiniPreview rows={lvl.rows} />
                </div>

                <span className="mt-2 w-full truncate text-center text-xs font-medium text-sky-100/80">
                  {lvl.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
