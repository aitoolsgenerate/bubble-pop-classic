export type GameScreen =
  | 'TITLE_MENU'
  | 'LEVEL_SELECT'
  | 'PLAYING'
  | 'PAUSED'
  | 'SETTINGS'
  | 'LEVEL_CLEAR'
  | 'GAME_OVER';

export type GameMode = 'LEVELS' | 'ENDLESS';

export type BubbleColorId = 'red' | 'blue' | 'green' | 'yellow' | 'purple' | 'orange';

export type PieceShape = 'bubble' | 'ball' | 'triangle' | 'star' | 'box';

export const PIECE_SHAPES: Array<{ id: PieceShape; label: string }> = [
  { id: 'bubble', label: 'Bubbles' },
  { id: 'ball', label: 'Balls' },
  { id: 'triangle', label: 'Triangles' },
  { id: 'star', label: 'Stars' },
  { id: 'box', label: 'Boxes' },
];

export type SpecialKind = 'bomb' | 'rainbow' | 'fireball';

export interface BubblePalette {
  id: BubbleColorId;
  label: string;
  base: string;
  light: string;
  dark: string;
  rim: string;
  glow: string;
  glyph: 'heart' | 'drop' | 'leaf' | 'star' | 'diamond' | 'ring';
}

export const BUBBLE_COLORS: Record<BubbleColorId, BubblePalette> = {
  red: {
    id: 'red',
    label: 'Ruby',
    base: '#ef2b3d',
    light: '#ff8a95',
    dark: '#8f0a1b',
    rim: '#ff5263',
    glow: 'rgba(239, 43, 61, 0.55)',
    glyph: 'heart',
  },
  blue: {
    id: 'blue',
    label: 'Sapphire',
    base: '#1e88ff',
    light: '#8fd0ff',
    dark: '#083a8c',
    rim: '#4eb2ff',
    glow: 'rgba(30, 136, 255, 0.55)',
    glyph: 'drop',
  },
  green: {
    id: 'green',
    label: 'Emerald',
    base: '#19c956',
    light: '#8cffaa',
    dark: '#066628',
    rim: '#4ae87d',
    glow: 'rgba(25, 201, 86, 0.55)',
    glyph: 'leaf',
  },
  yellow: {
    id: 'yellow',
    label: 'Sunburst',
    base: '#ffca18',
    light: '#fff59c',
    dark: '#a66d00',
    rim: '#ffe152',
    glow: 'rgba(255, 202, 24, 0.55)',
    glyph: 'star',
  },
  purple: {
    id: 'purple',
    label: 'Amethyst',
    base: '#a938ff',
    light: '#e2a3ff',
    dark: '#4d0a94',
    rim: '#c870ff',
    glow: 'rgba(169, 56, 255, 0.55)',
    glyph: 'diamond',
  },
  orange: {
    id: 'orange',
    label: 'Amber',
    base: '#ff7614',
    light: '#ffc480',
    dark: '#9c3400',
    rim: '#ff9d4a',
    glow: 'rgba(255, 118, 20, 0.55)',
    glyph: 'ring',
  },
};

export const COLOR_ORDER: BubbleColorId[] = ['red', 'blue', 'green', 'yellow', 'purple', 'orange'];

// Logical playfield dimensions — crisp classic vertical arcade ratio
export const BOARD_W = 528;
export const BOARD_H = 740;
export const WALL_PAD = 12;

export const BUBBLE_R = 22.8;
export const COL_SPACING = BUBBLE_R * 2; // 45.6
export const ROW_SPACING = BUBBLE_R * Math.sqrt(3); // ~39.49
export const EVEN_COLS = 11; // 11 * 45.6 = 501.6 (fits cleanly inside 528 - 2*12 = 504)
export const ODD_COLS = 10;
export const MAX_ROWS = 15;
export const TOP_OFFSET = 32; // Padding above row 0 center (ceiling line sits at TOP_OFFSET - BUBBLE_R)
export const CEILING_Y = TOP_OFFSET - BUBBLE_R; // ~9.2
export const GRID_LEFT = (BOARD_W - EVEN_COLS * COL_SPACING) / 2; // 13.2

export const SHOOTER_X = BOARD_W / 2;
export const SHOOTER_Y = BOARD_H - 96;
export const NEXT_BUBBLE_X = SHOOTER_X - 78;
export const NEXT_BUBBLE_Y = BOARD_H - 76;
export const DANGER_ROW_LIMIT = 12; // Bottom-most safe row index before game over triggers
export const DANGER_Y = TOP_OFFSET + DANGER_ROW_LIMIT * ROW_SPACING - 10;

export const PROJECTILE_SPEED = 1180;
export const MIN_AIM_ANGLE = Math.PI * 0.085; // ~15 deg above horizontal
export const MAX_AIM_ANGLE = Math.PI * 0.915;

export interface GridBubble {
  id: number;
  row: number;
  col: number;
  color: BubbleColorId;
  // Smooth visual wobble offset (recoil when nearby bubble lands)
  ox: number;
  oy: number;
  vx: number;
  vy: number;
  // Spawn/pop scale pulse
  scale: number;
  flash: number;
}

export interface ProjectileBubble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: BubbleColorId;
  special: SpecialKind | null;
  trail: Array<{ x: number; y: number; alpha: number }>;
  hitIds: Set<number>; // Used by fireball to avoid re-triggering same bubble
  bonusFirework?: boolean;
}

export interface FallingBubble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: BubbleColorId;
  rot: number;
  vRot: number;
  scored: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  kind: 'droplet' | 'spark' | 'smoke' | 'shard';
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
  lineWidth: number;
}

export interface ScorePopup {
  x: number;
  y: number;
  vy: number;
  text: string;
  subtext?: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface BonusCup {
  x: number;
  width: number;
  value: number;
  flash: number;
}

export interface BoosterCounts {
  bomb: number;
  rainbow: number;
  fireball: number;
}

export interface LevelDef {
  id: number;
  name: string;
  shots: number;
  colors: BubbleColorId[];
  starScores: [number, number, number];
  /** Strings of 11 (even) or 10 (odd) chars. '.' = empty, R/B/G/Y/P/O = color */
  rows: string[];
}

export interface SavedProgress {
  bestLevelScore: number;
  bestEndlessScore: number;
  unlockedLevel: number; // 1-indexed
  levelStars: Record<number, number>; // levelId -> 1..3
  levelHighScores: Record<number, number>;
  soundEnabled: boolean;
  sfxVolume: number; // 0..1
  musicEnabled: boolean;
  musicVolume: number; // 0..1
  pieceShape: PieceShape;
  colorAssist: boolean;
}

export interface HudSnapshot {
  screen: GameScreen;
  mode: GameMode;
  levelId: number;
  levelName: string;
  score: number;
  bestScore: number;
  shotsLeft: number;
  maxShots: number;
  combo: number;
  bubblesRemaining: number;
  boosters: BoosterCounts;
  activeBooster: SpecialKind | null;
  missCounter: number;
  missLimit: number;
  endlessWave: number;
  dangerLevel: number; // 0 safe, 1 warn, 2 critical
  earnedStars: number;
  starScores: [number, number, number];
  isNewBest: boolean;
  currentColor: BubbleColorId;
  nextColor: BubbleColorId;
  canSwap: boolean;
  inBonusCascade: boolean;
  unlockedLevel: number;
  levelStars: Record<number, number>;
  soundEnabled: boolean;
  sfxVolume: number;
  musicEnabled: boolean;
  musicVolume: number;
  pieceShape: PieceShape;
  colorAssist: boolean;
  totalStars: number;
}

export function getColsForRow(row: number): number {
  return row % 2 === 0 ? EVEN_COLS : ODD_COLS;
}

export function gridToWorld(row: number, col: number): { x: number; y: number } {
  const isOdd = row % 2 === 1;
  const x = GRID_LEFT + col * COL_SPACING + BUBBLE_R + (isOdd ? BUBBLE_R : 0);
  const y = TOP_OFFSET + row * ROW_SPACING;
  return { x, y };
}
