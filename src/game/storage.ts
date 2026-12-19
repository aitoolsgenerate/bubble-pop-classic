import type { SavedProgress } from './types';

const STORAGE_KEY = 'bubble_pop_classic_save_v1';

export function getDefaultProgress(): SavedProgress {
  return {
    bestLevelScore: 0,
    bestEndlessScore: 0,
    unlockedLevel: 1,
    levelStars: {},
    levelHighScores: {},
    soundEnabled: true,
    sfxVolume: 0.85,
    musicEnabled: true,
    musicVolume: 0.45,
    pieceShape: 'bubble',
    colorAssist: false,
  };
}

export function loadProgress(): SavedProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultProgress();
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    return {
      ...getDefaultProgress(),
      ...parsed,
      levelStars: parsed.levelStars && typeof parsed.levelStars === 'object' ? parsed.levelStars : {},
      levelHighScores:
        parsed.levelHighScores && typeof parsed.levelHighScores === 'object'
          ? parsed.levelHighScores
          : {},
      sfxVolume:
        typeof parsed.sfxVolume === 'number' ? Math.max(0, Math.min(1, parsed.sfxVolume)) : 0.85,
      musicVolume:
        typeof parsed.musicVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.musicVolume))
          : 0.45,
      pieceShape:
        parsed.pieceShape === 'bubble' ||
        parsed.pieceShape === 'ball' ||
        parsed.pieceShape === 'triangle' ||
        parsed.pieceShape === 'star' ||
        parsed.pieceShape === 'box'
          ? parsed.pieceShape
          : 'bubble',
    };
  } catch {
    return getDefaultProgress();
  }
}

export function saveProgress(progress: SavedProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors silently
  }
}
