import { LEVELS, generateEndlessRow, parseGridRows } from './levels';
import { renderGame, type AimPreview } from './renderer';
import { sound } from './sound';
import { loadProgress, saveProgress } from './storage';
import {
  BOARD_H,
  BOARD_W,
  BUBBLE_COLORS,
  BUBBLE_R,
  CEILING_Y,
  COL_SPACING,
  DANGER_ROW_LIMIT,
  MAX_AIM_ANGLE,
  MAX_ROWS,
  MIN_AIM_ANGLE,
  NEXT_BUBBLE_X,
  NEXT_BUBBLE_Y,
  PROJECTILE_SPEED,
  SHOOTER_X,
  SHOOTER_Y,
  WALL_PAD,
  getColsForRow,
  gridToWorld,
  type BonusCup,
  type BoosterCounts,
  type BubbleColorId,
  type FallingBubble,
  type GameMode,
  type GameScreen,
  type GridBubble,
  type HudSnapshot,
  type Particle,
  type PieceShape,
  type ProjectileBubble,
  type SavedProgress,
  type ScorePopup,
  type Shockwave,
  type SpecialKind,
} from './types';

// Exact staggered hex neighbors for offset rows
const EVEN_DIRS: Array<[number, number]> = [
  [-1, -1],
  [-1, 0],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
];

const ODD_DIRS: Array<[number, number]> = [
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, 0],
  [1, 1],
];

export class BubbleGameEngine {
  private onHudChange: (snapshot: HudSnapshot) => void;
  private progress: SavedProgress;

  private screen: GameScreen = 'TITLE_MENU';
  private returnScreen: GameScreen = 'TITLE_MENU';
  private mode: GameMode = 'LEVELS';
  private levelId = 1;
  private score = 0;
  private shotsLeft = 28;
  private maxShots = 28;
  private combo = 0;
  private earnedStars = 0;
  private isNewBest = false;

  private boosters: BoosterCounts = { bomb: 1, rainbow: 1, fireball: 1 };
  private activeBooster: SpecialKind | null = null;

  private missCounter = 0;
  private missLimit = 6;
  private endlessWave = 1;
  private ceilingOffset = 0;

  private grid: Map<string, GridBubble> = new Map();
  private nextBubbleId = 1;

  private currentColor: BubbleColorId = 'red';
  private nextColor: BubbleColorId = 'blue';
  private projectile: ProjectileBubble | null = null;
  private falling: FallingBubble[] = [];
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private popups: ScorePopup[] = [];
  private cups: BonusCup[] = [];

  private aimAngle = Math.PI / 2;
  private showAim = false;
  private recoil = 0;
  private swapAnim = 0;
  private isSwapping = false;
  private shakeMag = 0;
  private time = 0;

  // Bonus cascade when board is cleared with extra shots left
  private inBonusCascade = false;
  private bonusTimer = 0;
  private pendingFinish: 'CLEAR' | 'GAME_OVER' | null = null;
  private finishDelay = 0;
  private dropScoreCount = 0;

  constructor(onHudChange: (snapshot: HudSnapshot) => void) {
    this.onHudChange = onHudChange;
    this.progress = loadProgress();
    sound.setEnabled(this.progress.soundEnabled);
    sound.setSfxVolume(this.progress.sfxVolume);
    sound.setMusicEnabled(this.progress.musicEnabled);
    sound.setMusicVolume(this.progress.musicVolume);
    this.initCups();
    this.loadAmbientShowcase();
    this.emitHud();
  }

  private key(row: number, col: number): string {
    return `${row},${col}`;
  }

  private initCups(): void {
    const values = [50, 100, 250, 100, 50];
    const w = (BOARD_W - WALL_PAD * 2) / values.length;
    this.cups = values.map((val, i) => ({
      x: WALL_PAD + i * w,
      width: w,
      value: val,
      flash: 0,
    }));
  }

  private loadAmbientShowcase(): void {
    this.grid.clear();
    const showcase = LEVELS[1]; // Colorful Rainbow V-Chevron behind title menu!
    const parsed = parseGridRows(showcase.rows);
    for (const item of parsed) {
      this.placeGridBubble(item.row, item.col, item.color);
    }
    this.falling = [];
    this.particles = [];
    this.shockwaves = [];
    this.popups = [];
    this.projectile = null;
    this.ceilingOffset = 0;
  }

  private placeGridBubble(row: number, col: number, color: BubbleColorId): GridBubble {
    const b: GridBubble = {
      id: this.nextBubbleId++,
      row,
      col,
      color,
      ox: 0,
      oy: 0,
      vx: 0,
      vy: 0,
      scale: 1,
      flash: 0,
    };
    this.grid.set(this.key(row, col), b);
    return b;
  }

  private getNeighbors(row: number, col: number): Array<{ row: number; col: number }> {
    const dirs = row % 2 === 0 ? EVEN_DIRS : ODD_DIRS;
    const out: Array<{ row: number; col: number }> = [];
    for (const [dr, dc] of dirs) {
      const nr = row + dr;
      const nc = col + dc;
      if (nr >= 0 && nr < MAX_ROWS && nc >= 0 && nc < getColsForRow(nr)) {
        out.push({ row: nr, col: nc });
      }
    }
    return out;
  }

  private getPresentColors(): BubbleColorId[] {
    const set = new Set<BubbleColorId>();
    for (const b of this.grid.values()) {
      set.add(b.color);
    }
    if (set.size > 0) return Array.from(set);
    if (this.mode === 'LEVELS') {
      return LEVELS[(this.levelId - 1) % LEVELS.length].colors;
    }
    return ['red', 'blue', 'green', 'yellow'];
  }

  private pickSmartColor(avoidEmpty = true): BubbleColorId {
    const present = this.getPresentColors();
    if (!avoidEmpty || present.length === 0) {
      return ['red', 'blue', 'green', 'yellow'][Math.floor(Math.random() * 4)] as BubbleColorId;
    }
    return present[Math.floor(Math.random() * present.length)];
  }

  private ensureValidShooterColors(): void {
    const present = this.getPresentColors();
    if (present.length === 0) return;
    if (!present.includes(this.currentColor)) {
      this.currentColor = present[Math.floor(Math.random() * present.length)];
    }
    if (!present.includes(this.nextColor)) {
      this.nextColor = present[Math.floor(Math.random() * present.length)];
    }
  }

  // --- Public UI Actions ---

  public startLevel(levelId: number): void {
    sound.unlock();
    const clamped = Math.max(1, Math.min(LEVELS.length, levelId));
    this.mode = 'LEVELS';
    this.levelId = clamped;
    const def = LEVELS[clamped - 1];
    this.score = 0;
    this.shotsLeft = def.shots;
    this.maxShots = def.shots;
    this.combo = 0;
    this.earnedStars = 0;
    this.isNewBest = false;
    this.boosters = { bomb: 1, rainbow: 1, fireball: 1 };
    this.activeBooster = null;
    this.missCounter = 0;
    this.missLimit = 6;
    this.ceilingOffset = 0;
    this.inBonusCascade = false;
    this.pendingFinish = null;
    this.finishDelay = 0;
    this.dropScoreCount = 0;

    this.grid.clear();
    const parsed = parseGridRows(def.rows);
    for (const item of parsed) {
      const b = this.placeGridBubble(item.row, item.col, item.color);
      b.scale = 0.2;
    }

    this.projectile = null;
    this.falling = [];
    this.particles = [];
    this.shockwaves = [];
    this.popups = [];
    this.aimAngle = Math.PI / 2;
    this.currentColor = this.pickSmartColor();
    this.nextColor = this.pickSmartColor();
    this.screen = 'PLAYING';
    this.emitHud();
  }

  public startEndless(): void {
    sound.unlock();
    this.mode = 'ENDLESS';
    this.levelId = 1;
    this.score = 0;
    this.shotsLeft = 999;
    this.maxShots = 999;
    this.combo = 0;
    this.earnedStars = 0;
    this.isNewBest = false;
    this.boosters = { bomb: 1, rainbow: 1, fireball: 1 };
    this.activeBooster = null;
    this.missCounter = 0;
    this.missLimit = 6;
    this.endlessWave = 1;
    this.ceilingOffset = 0;
    this.inBonusCascade = false;
    this.pendingFinish = null;
    this.finishDelay = 0;
    this.dropScoreCount = 0;

    this.grid.clear();
    for (let r = 0; r < 6; r++) {
      const colors = generateEndlessRow(r, 1);
      for (let c = 0; c < colors.length; c++) {
        const b = this.placeGridBubble(r, c, colors[c]);
        b.scale = 0.2;
      }
    }

    this.projectile = null;
    this.falling = [];
    this.particles = [];
    this.shockwaves = [];
    this.popups = [];
    this.aimAngle = Math.PI / 2;
    this.currentColor = this.pickSmartColor();
    this.nextColor = this.pickSmartColor();
    this.screen = 'PLAYING';
    this.emitHud();
  }

  public openLevelSelect(): void {
    sound.unlock();
    this.screen = 'LEVEL_SELECT';
    this.emitHud();
  }

  public goToTitle(): void {
    this.screen = 'TITLE_MENU';
    this.inBonusCascade = false;
    this.pendingFinish = null;
    this.loadAmbientShowcase();
    this.emitHud();
  }

  public togglePause(): void {
    if (this.screen === 'SETTINGS') {
      this.closeSettings();
      return;
    }
    if (this.screen === 'PLAYING') {
      this.screen = 'PAUSED';
      sound.setMusicDucked(true);
      this.emitHud();
    } else if (this.screen === 'PAUSED') {
      this.screen = 'PLAYING';
      sound.setMusicDucked(false);
      this.emitHud();
    }
  }

  public openSettings(): void {
    sound.unlock();
    if (this.screen !== 'SETTINGS') {
      this.returnScreen = this.screen;
    }
    this.screen = 'SETTINGS';
    sound.setMusicDucked(true);
    this.emitHud();
  }

  public closeSettings(): void {
    this.screen = this.returnScreen === 'SETTINGS' ? 'TITLE_MENU' : this.returnScreen;
    sound.setMusicDucked(this.screen === 'PAUSED');
    this.emitHud();
  }

  public restart(): void {
    sound.setMusicDucked(false);
    if (this.mode === 'LEVELS') {
      this.startLevel(this.levelId);
    } else {
      this.startEndless();
    }
  }

  public nextLevel(): void {
    sound.setMusicDucked(false);
    if (this.levelId < LEVELS.length) {
      this.startLevel(this.levelId + 1);
    } else {
      this.openLevelSelect();
    }
  }

  public toggleSound(): void {
    sound.unlock();
    this.progress.soundEnabled = !this.progress.soundEnabled;
    sound.setEnabled(this.progress.soundEnabled);
    saveProgress(this.progress);
    this.emitHud();
  }

  public setSfxVolume(vol: number): void {
    sound.unlock();
    const clamped = Math.max(0, Math.min(1, vol));
    this.progress.sfxVolume = clamped;
    if (clamped > 0 && !this.progress.soundEnabled) {
      this.progress.soundEnabled = true;
      sound.setEnabled(true);
    }
    sound.setSfxVolume(clamped);
    saveProgress(this.progress);
    this.emitHud();
  }

  public toggleMusic(): void {
    this.progress.musicEnabled = !this.progress.musicEnabled;
    sound.setMusicEnabled(this.progress.musicEnabled);
    if (this.progress.musicEnabled) {
      sound.unlock();
    }
    saveProgress(this.progress);
    this.emitHud();
  }

  public setMusicVolume(vol: number): void {
    const clamped = Math.max(0, Math.min(1, vol));
    this.progress.musicVolume = clamped;
    if (clamped > 0 && !this.progress.musicEnabled) {
      this.progress.musicEnabled = true;
      sound.setMusicEnabled(true);
    }
    sound.setMusicVolume(clamped);
    sound.unlock();
    saveProgress(this.progress);
    this.emitHud();
  }

  public setPieceShape(shape: PieceShape): void {
    sound.unlock();
    this.progress.pieceShape = shape;
    sound.playSwap();
    saveProgress(this.progress);
    this.emitHud();
  }

  public toggleColorAssist(): void {
    this.progress.colorAssist = !this.progress.colorAssist;
    saveProgress(this.progress);
    this.emitHud();
  }

  public resetProgress(): void {
    this.progress.bestLevelScore = 0;
    this.progress.bestEndlessScore = 0;
    this.progress.unlockedLevel = 1;
    this.progress.levelStars = {};
    this.progress.levelHighScores = {};
    saveProgress(this.progress);
    this.emitHud();
  }

  public toggleBooster(kind: SpecialKind): void {
    if (this.screen !== 'PLAYING' || this.projectile || this.inBonusCascade) return;
    sound.unlock();
    if (this.boosters[kind] <= 0) return;
    if (this.activeBooster === kind) {
      this.activeBooster = null;
    } else {
      this.activeBooster = kind;
      sound.playSwap();
    }
    this.emitHud();
  }

  public swapBubbles(): void {
    if (this.screen !== 'PLAYING' || this.projectile || this.isSwapping || this.inBonusCascade) return;
    if (this.activeBooster) {
      this.activeBooster = null;
    }
    sound.unlock();
    sound.playSwap();
    this.isSwapping = true;
    this.swapAnim = 0;
  }

  public adjustAim(deltaAngle: number): void {
    this.aimAngle = Math.max(MIN_AIM_ANGLE, Math.min(MAX_AIM_ANGLE, this.aimAngle + deltaAngle));
    this.showAim = true;
  }

  public setAimFromBoardPoint(bx: number, by: number, active: boolean): void {
    if (this.screen !== 'PLAYING') return;
    this.showAim = active;
    const dx = bx - SHOOTER_X;
    const dy = SHOOTER_Y - by;
    if (dy <= 14) {
      // Clamp cleanly near the horizontal limit on whichever side pointer is on
      this.aimAngle = dx >= 0 ? MIN_AIM_ANGLE : MAX_AIM_ANGLE;
      return;
    }
    let angle = Math.atan2(dy, dx);
    angle = Math.max(MIN_AIM_ANGLE, Math.min(MAX_AIM_ANGLE, angle));
    this.aimAngle = angle;
  }

  public handleBoardTapOrRelease(bx: number, by: number): void {
    if (this.screen !== 'PLAYING' || this.inBonusCascade || this.pendingFinish) return;
    sound.unlock();

    // Clicking on reserve pedestal swaps bubbles!
    const distReserve = Math.hypot(bx - NEXT_BUBBLE_X, by - NEXT_BUBBLE_Y);
    if (distReserve <= 30) {
      this.swapBubbles();
      return;
    }

    // Ignore clicks directly below the shooter unless clearly aiming
    if (by > SHOOTER_Y - 6) return;

    this.setAimFromBoardPoint(bx, by, true);
    this.shoot();
  }

  public shoot(): void {
    if (
      this.screen !== 'PLAYING' ||
      this.projectile ||
      this.isSwapping ||
      this.inBonusCascade ||
      this.pendingFinish
    ) {
      return;
    }
    if (this.mode === 'LEVELS' && this.shotsLeft <= 0) return;

    sound.unlock();
    const special = this.activeBooster;
    if (special) {
      this.boosters[special] = Math.max(0, this.boosters[special] - 1);
      this.activeBooster = null;
    } else if (this.mode === 'LEVELS') {
      this.shotsLeft = Math.max(0, this.shotsLeft - 1);
    }

    const vx = Math.cos(this.aimAngle) * PROJECTILE_SPEED;
    const vy = -Math.sin(this.aimAngle) * PROJECTILE_SPEED;

    this.projectile = {
      x: SHOOTER_X,
      y: SHOOTER_Y,
      vx,
      vy,
      color: this.currentColor,
      special,
      trail: [],
      hitIds: new Set(),
    };

    this.recoil = 1;
    sound.playShoot(Boolean(special));

    // Advance queue immediately so reserve looks ready
    this.currentColor = this.nextColor;
    this.nextColor = this.pickSmartColor();
    this.emitHud();
  }

  // --- Aim Raycast (matches exact projectile bounce & hit radius) ---

  private computeAimPreview(): AimPreview | null {
    if (this.screen !== 'PLAYING' || this.projectile || this.inBonusCascade || this.pendingFinish) {
      return null;
    }

    const points: Array<{ x: number; y: number }> = [{ x: SHOOTER_X, y: SHOOTER_Y }];
    let x = SHOOTER_X;
    let y = SHOOTER_Y;
    let dx = Math.cos(this.aimAngle);
    let dy = -Math.sin(this.aimAngle);

    const minX = WALL_PAD + BUBBLE_R;
    const maxX = BOARD_W - WALL_PAD - BUBBLE_R;
    const step = 6;
    const hitDist = BUBBLE_R * 1.76;
    let bounces = 0;
    let snapTarget: { x: number; y: number } | null = null;
    const isFireball = this.activeBooster === 'fireball';

    for (let i = 0; i < 240; i++) {
      x += dx * step;
      y += dy * step;

      if (x <= minX) {
        x = minX + (minX - x);
        dx = Math.abs(dx);
        points.push({ x: minX, y });
        bounces++;
        if (bounces > 2) break;
      } else if (x >= maxX) {
        x = maxX - (x - maxX);
        dx = -Math.abs(dx);
        points.push({ x: maxX, y });
        bounces++;
        if (bounces > 2) break;
      }

      if (y <= CEILING_Y + BUBBLE_R + this.ceilingOffset) {
        points.push({ x, y: CEILING_Y + BUBBLE_R + this.ceilingOffset });
        if (!isFireball) {
          const cell = this.findNearestEmptyCell(x, CEILING_Y + BUBBLE_R + this.ceilingOffset);
          if (cell) snapTarget = gridToWorld(cell.row, cell.col);
        }
        break;
      }

      if (!isFireball) {
        let hit = false;
        for (const b of this.grid.values()) {
          const pos = gridToWorld(b.row, b.col);
          if (Math.hypot(x - pos.x, y - (pos.y + this.ceilingOffset)) <= hitDist) {
            points.push({ x, y });
            const cell = this.findNearestEmptyCell(x, y);
            if (cell) snapTarget = gridToWorld(cell.row, cell.col);
            hit = true;
            break;
          }
        }
        if (hit) break;
      }
    }

    if (points.length === 1) {
      points.push({ x, y });
    }
    return { points, snapTarget };
  }

  private findNearestEmptyCell(x: number, y: number): { row: number; col: number } | null {
    const adjustedY = y - this.ceilingOffset;
    let bestRow = -1;
    let bestCol = -1;
    let bestDist = Infinity;

    const estRow = Math.round((adjustedY - (CEILING_Y + BUBBLE_R)) / (BUBBLE_R * Math.sqrt(3)));
    const rMin = Math.max(0, estRow - 2);
    const rMax = Math.min(MAX_ROWS - 1, estRow + 2);

    for (let r = rMin; r <= rMax; r++) {
      const cols = getColsForRow(r);
      for (let c = 0; c < cols; c++) {
        if (this.grid.has(this.key(r, c))) continue;
        const pos = gridToWorld(r, c);
        const d = Math.hypot(x - pos.x, adjustedY - pos.y);
        if (d < bestDist) {
          bestDist = d;
          bestRow = r;
          bestCol = c;
        }
      }
    }

    if (bestRow === -1) return null;
    return { row: bestRow, col: bestCol };
  }

  // --- Match-3 / Special / Floating Drop Logic ---

  private applyNeighborRecoil(x: number, y: number, strength = 7): void {
    const maxD = COL_SPACING * 2.8;
    for (const b of this.grid.values()) {
      const pos = gridToWorld(b.row, b.col);
      const dx = pos.x - x;
      const dy = pos.y - y;
      const d = Math.hypot(dx, dy);
      if (d > 1 && d < maxD) {
        const f = (1 - d / maxD) * strength;
        b.vx += (dx / d) * f * 18;
        b.vy += (dy / d) * f * 18;
      }
    }
  }

  private spawnPopParticles(x: number, y: number, colorId: BubbleColorId | 'fire' | 'rainbow', count = 11): void {
    const palette =
      colorId === 'fire'
        ? ['#fef08a', '#fb923c', '#ef4444', '#ffffff']
        : colorId === 'rainbow'
          ? ['#ef2b3d', '#ffca18', '#19c956', '#1e88ff', '#a938ff', '#ffffff']
          : [BUBBLE_COLORS[colorId].light, BUBBLE_COLORS[colorId].base, '#ffffff'];

    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 240;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        radius: 3.2 + Math.random() * 5.2,
        color: palette[Math.floor(Math.random() * palette.length)],
        alpha: 1,
        life: 0,
        maxLife: 0.34 + Math.random() * 0.28,
        gravity: colorId === 'fire' ? -90 : 480,
        kind: i % 3 === 0 ? 'spark' : 'droplet',
      });
    }

    this.shockwaves.push({
      x,
      y,
      radius: BUBBLE_R * 0.5,
      maxRadius: BUBBLE_R * (colorId === 'fire' ? 2.6 : 1.75),
      color: colorId === 'fire' ? '#fb923c' : colorId === 'rainbow' ? '#ffffff' : BUBBLE_COLORS[colorId].light,
      alpha: 0.85,
      lineWidth: colorId === 'fire' ? 4 : 2.8,
    });
  }

  private addPopup(x: number, y: number, text: string, color = '#ffffff', subtext?: string, scale = 1): void {
    const clampedX = Math.max(66, Math.min(BOARD_W - 66, x));
    this.popups.push({
      x: clampedX,
      y: Math.max(54, y),
      vy: -56,
      text,
      subtext,
      color,
      scale,
      life: 0,
      maxLife: 0.92,
    });
  }

  private getSameColorCluster(startRow: number, startCol: number, color: BubbleColorId): GridBubble[] {
    const visited = new Set<string>();
    const queue: Array<{ row: number; col: number }> = [{ row: startRow, col: startCol }];
    const cluster: GridBubble[] = [];
    visited.add(this.key(startRow, startCol));

    while (queue.length > 0) {
      const cur = queue.shift()!;
      const b = this.grid.get(this.key(cur.row, cur.col));
      if (!b || b.color !== color) continue;
      cluster.push(b);

      for (const n of this.getNeighbors(cur.row, cur.col)) {
        const nk = this.key(n.row, n.col);
        if (!visited.has(nk)) {
          visited.add(nk);
          const nb = this.grid.get(nk);
          if (nb && nb.color === color) queue.push(n);
        }
      }
    }
    return cluster;
  }

  private detachFloatingBubbles(): number {
    const connected = new Set<string>();
    const queue: Array<{ row: number; col: number }> = [];

    for (let c = 0; c < getColsForRow(0); c++) {
      const k = this.key(0, c);
      if (this.grid.has(k)) {
        connected.add(k);
        queue.push({ row: 0, col: c });
      }
    }

    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const n of this.getNeighbors(cur.row, cur.col)) {
        const nk = this.key(n.row, n.col);
        if (!connected.has(nk) && this.grid.has(nk)) {
          connected.add(nk);
          queue.push(n);
        }
      }
    }

    let dropped = 0;
    const toRemove: string[] = [];
    for (const [k, b] of this.grid.entries()) {
      if (!connected.has(k)) {
        const pos = gridToWorld(b.row, b.col);
        this.falling.push({
          x: pos.x,
          y: pos.y + this.ceilingOffset,
          vx: (Math.random() - 0.5) * 180,
          vy: -130 - Math.random() * 140,
          color: b.color,
          rot: 0,
          vRot: (Math.random() - 0.5) * 6,
          scored: false,
        });
        toRemove.push(k);
        dropped++;
      }
    }

    for (const k of toRemove) this.grid.delete(k);

    if (dropped > 0) {
      this.score += dropped * 80;
      if (dropped >= 4) {
        this.addPopup(BOARD_W / 2, 220, `DROP +${dropped * 80}`, '#fde047', `${dropped} BUBBLES`, 1.1);
      }
    }
    return dropped;
  }

  private resolveBombImpact(impactX: number, impactY: number): void {
    sound.playExplosion();
    this.shakeMag = Math.max(this.shakeMag, 12);
    const blastRadius = COL_SPACING * 2.25;
    const popped: GridBubble[] = [];

    for (const [k, b] of Array.from(this.grid.entries())) {
      const pos = gridToWorld(b.row, b.col);
      if (Math.hypot(pos.x - impactX, pos.y + this.ceilingOffset - impactY) <= blastRadius) {
        popped.push(b);
        this.grid.delete(k);
        this.spawnPopParticles(pos.x, pos.y + this.ceilingOffset, b.color, 9);
      }
    }

    this.spawnPopParticles(impactX, impactY, 'fire', 28);
    this.shockwaves.push({
      x: impactX,
      y: impactY,
      radius: 16,
      maxRadius: blastRadius + 24,
      color: '#fde047',
      alpha: 1,
      lineWidth: 6,
    });

    this.combo++;
    const pts = popped.length * 100 + 250;
    this.score += pts;
    this.addPopup(impactX, impactY, `+${pts}`, '#fde047', 'BLAST!', 1.2);
    this.applyNeighborRecoil(impactX, impactY, 13);
    this.detachFloatingBubbles();
    this.missCounter = 0;
    this.afterTurnResolved();
  }

  private resolveRainbowImpact(row: number, col: number, impactX: number, impactY: number): void {
    sound.playRainbow();
    this.shakeMag = Math.max(this.shakeMag, 8);
    const neighbors = this.getNeighbors(row, col);
    const adjColors = new Set<BubbleColorId>();
    for (const n of neighbors) {
      const nb = this.grid.get(this.key(n.row, n.col));
      if (nb) adjColors.add(nb.color);
    }

    const toPop = new Map<string, GridBubble>();
    for (const n of neighbors) {
      const nb = this.grid.get(this.key(n.row, n.col));
      if (nb && adjColors.has(nb.color)) {
        const cluster = this.getSameColorCluster(nb.row, nb.col, nb.color);
        for (const cb of cluster) toPop.set(this.key(cb.row, cb.col), cb);
      }
    }

    for (const [k, b] of toPop.entries()) {
      const pos = gridToWorld(b.row, b.col);
      this.spawnPopParticles(pos.x, pos.y + this.ceilingOffset, b.color, 10);
      this.grid.delete(k);
    }

    this.spawnPopParticles(impactX, impactY, 'rainbow', 26);
    const pts = Math.max(150, toPop.size * 110);
    this.score += pts;
    this.combo++;
    this.addPopup(impactX, impactY, `+${pts}`, '#ffffff', 'RAINBOW POP!', 1.2);
    this.applyNeighborRecoil(impactX, impactY, 10);
    this.detachFloatingBubbles();
    this.missCounter = 0;
    this.afterTurnResolved();
  }

  private snapProjectileAndResolve(p: ProjectileBubble): void {
    const cell = this.findNearestEmptyCell(p.x, p.y);
    if (!cell) {
      this.afterTurnResolved();
      return;
    }

    const pos = gridToWorld(cell.row, cell.col);
    const visualY = pos.y + this.ceilingOffset;

    if (p.special === 'bomb') {
      this.resolveBombImpact(pos.x, visualY);
      return;
    }
    if (p.special === 'rainbow') {
      this.resolveRainbowImpact(cell.row, cell.col, pos.x, visualY);
      return;
    }

    const placed = this.placeGridBubble(cell.row, cell.col, p.color);
    placed.scale = 1.24;
    placed.flash = 0.65;
    this.applyNeighborRecoil(pos.x, pos.y, 6);

    const cluster = this.getSameColorCluster(cell.row, cell.col, p.color);
    if (cluster.length >= 3) {
      this.combo++;
      let avgX = 0;
      let avgY = 0;
      for (const cb of cluster) {
        const cp = gridToWorld(cb.row, cb.col);
        avgX += cp.x;
        avgY += cp.y + this.ceilingOffset;
        this.spawnPopParticles(cp.x, cp.y + this.ceilingOffset, cb.color, 10);
        this.grid.delete(this.key(cb.row, cb.col));
      }
      avgX /= cluster.length;
      avgY /= cluster.length;

      sound.playPop(Math.min(this.combo - 1, 6), cluster.length);
      const comboMult = Math.min(4, 1 + (this.combo - 1) * 0.25);
      const pts = Math.round(cluster.length * 60 * comboMult + (cluster.length > 3 ? (cluster.length - 3) * 50 : 0));
      this.score += pts;

      const sub =
        this.combo >= 3
          ? `×${this.combo} COMBO`
          : cluster.length >= 5
            ? 'AWESOME!'
            : undefined;
      this.addPopup(avgX, avgY, `+${pts}`, BUBBLE_COLORS[p.color].light, sub, Math.min(1.28, 0.95 + this.combo * 0.08));

      if (cluster.length >= 5 || this.combo >= 3) {
        this.shakeMag = Math.max(this.shakeMag, 6);
      }

      // Reward a bonus power-up on every 5th consecutive match combo!
      if (this.combo > 0 && this.combo % 5 === 0) {
        const pick: SpecialKind = (['bomb', 'rainbow', 'fireball'] as SpecialKind[])[
          Math.floor(Math.random() * 3)
        ];
        this.boosters[pick] = Math.min(9, this.boosters[pick] + 1);
        this.addPopup(BOARD_W / 2, 160, `+1 ${pick.toUpperCase()}`, '#fef08a', 'COMBO BONUS', 1.15);
      }

      this.detachFloatingBubbles();
      this.missCounter = 0;
    } else {
      sound.playSnap();
      this.combo = 0;
      if (this.mode === 'ENDLESS') {
        this.missCounter++;
        if (this.missCounter >= this.missLimit) {
          this.pushNewEndlessRow();
        }
      }
    }

    this.afterTurnResolved();
  }

  private pushNewEndlessRow(): void {
    sound.playPushRow();
    this.missCounter = 0;
    this.endlessWave++;
    if (this.endlessWave % 4 === 0 && this.missLimit > 3) {
      this.missLimit--;
    }

    // Shift all existing rows down by 2 (preserves even/odd parity nicely so columns never break!)
    const entries = Array.from(this.grid.values());
    this.grid.clear();
    for (const b of entries) {
      const nr = b.row + 2;
      if (nr < MAX_ROWS) {
        b.row = nr;
        this.grid.set(this.key(nr, b.col), b);
      }
    }

    // Add 2 fresh rows at top
    for (let r = 0; r < 2; r++) {
      const colors = generateEndlessRow(r, this.endlessWave);
      for (let c = 0; c < colors.length; c++) {
        this.placeGridBubble(r, c, colors[c]);
      }
    }

    // Animate smooth slide-in
    this.ceilingOffset = -78;
    this.shakeMag = Math.max(this.shakeMag, 5);
  }

  private getDangerLevel(): number {
    let maxRow = 0;
    for (const b of this.grid.values()) {
      if (b.row > maxRow) maxRow = b.row;
    }
    if (maxRow >= DANGER_ROW_LIMIT - 1) return 2;
    if (maxRow >= DANGER_ROW_LIMIT - 3) return 1;
    return 0;
  }

  private hasCrossedDangerLine(): boolean {
    for (const b of this.grid.values()) {
      if (b.row >= DANGER_ROW_LIMIT) return true;
    }
    return false;
  }

  private afterTurnResolved(): void {
    this.ensureValidShooterColors();

    // Win check: board cleared!
    if (this.grid.size === 0) {
      if (this.mode === 'LEVELS') {
        if (this.shotsLeft > 0) {
          this.inBonusCascade = true;
          this.bonusTimer = 0.08;
        } else {
          this.triggerWin();
        }
      } else {
        // Endless wave clear bonus!
        this.score += 1000;
        this.addPopup(BOARD_W / 2, BOARD_H / 2 - 40, '+1000', '#fef08a', 'WAVE CLEARED!', 1.35);
        this.endlessWave++;
        for (let r = 0; r < 5; r++) {
          const colors = generateEndlessRow(r, this.endlessWave);
          for (let c = 0; c < colors.length; c++) {
            const b = this.placeGridBubble(r, c, colors[c]);
            b.scale = 0.15;
          }
        }
        this.ensureValidShooterColors();
      }
      this.emitHud();
      return;
    }

    // Lose check: crossed danger line or out of shots
    if (this.hasCrossedDangerLine()) {
      this.pendingFinish = 'GAME_OVER';
      this.finishDelay = 0.55;
      this.emitHud();
      return;
    }

    if (this.mode === 'LEVELS' && this.shotsLeft <= 0) {
      this.pendingFinish = 'GAME_OVER';
      this.finishDelay = 0.65;
      this.emitHud();
      return;
    }

    this.emitHud();
  }

  private triggerWin(): void {
    sound.playWin();
    const def = LEVELS[this.levelId - 1];
    let stars = 1;
    if (this.score >= def.starScores[2]) stars = 3;
    else if (this.score >= def.starScores[1]) stars = 2;
    this.earnedStars = stars;

    const prevBest = this.progress.bestLevelScore;
    this.isNewBest = this.score > prevBest;
    if (this.score > this.progress.bestLevelScore) {
      this.progress.bestLevelScore = this.score;
    }
    if (this.score > (this.progress.levelHighScores[this.levelId] ?? 0)) {
      this.progress.levelHighScores[this.levelId] = this.score;
    }
    if (stars > (this.progress.levelStars[this.levelId] ?? 0)) {
      this.progress.levelStars[this.levelId] = stars;
    }
    if (this.levelId + 1 > this.progress.unlockedLevel && this.levelId < LEVELS.length) {
      this.progress.unlockedLevel = this.levelId + 1;
    }
    saveProgress(this.progress);
    this.screen = 'LEVEL_CLEAR';
    this.emitHud();
  }

  private triggerGameOver(): void {
    sound.playGameOver();
    if (this.mode === 'ENDLESS') {
      this.isNewBest = this.score > this.progress.bestEndlessScore;
      if (this.score > this.progress.bestEndlessScore) {
        this.progress.bestEndlessScore = this.score;
        saveProgress(this.progress);
      }
    } else {
      this.isNewBest = this.score > (this.progress.levelHighScores[this.levelId] ?? 0);
      if (this.isNewBest) {
        this.progress.levelHighScores[this.levelId] = this.score;
        saveProgress(this.progress);
      }
    }
    this.screen = 'GAME_OVER';
    this.emitHud();
  }

  // --- Frame Update & Render ---

  public updateAndRender(ctx: CanvasRenderingContext2D, rawDt: number): void {
    const dt = Math.min(rawDt, 0.05);
    this.time += dt;

    if (
      this.screen === 'PAUSED' ||
      (this.screen === 'SETTINGS' &&
        (this.returnScreen === 'PLAYING' || this.returnScreen === 'PAUSED'))
    ) {
      this.renderFrame(ctx);
      return;
    }

    // Decay recoil, shake, ceiling slide animation
    this.recoil = Math.max(0, this.recoil - dt * 5.2);
    this.shakeMag = Math.max(0, this.shakeMag - dt * 32);
    if (this.ceilingOffset < 0) {
      this.ceilingOffset = Math.min(0, this.ceilingOffset + dt * 240);
    }

    // Swap bubble animation
    if (this.isSwapping) {
      this.swapAnim += dt * 7.2;
      if (this.swapAnim >= 1) {
        const tmp = this.currentColor;
        this.currentColor = this.nextColor;
        this.nextColor = tmp;
        this.swapAnim = 0;
        this.isSwapping = false;
        this.emitHud();
      }
    }

    // Update grid bubble spring wobble & spawn scale
    for (const b of this.grid.values()) {
      b.scale += (1 - b.scale) * Math.min(1, dt * 14);
      b.flash = Math.max(0, b.flash - dt * 4.5);
      // Damped harmonic spring back to cell center
      const k = 180;
      const damp = 14;
      b.vx += (-k * b.ox - damp * b.vx) * dt;
      b.vy += (-k * b.oy - damp * b.vy) * dt;
      b.ox += b.vx * dt;
      b.oy += b.vy * dt;
    }

    // Bonus leftover shot fireworks cascade on Level Clear!
    if (this.inBonusCascade) {
      this.bonusTimer -= dt;
      if (this.bonusTimer <= 0) {
        if (this.shotsLeft > 0) {
          this.shotsLeft--;
          const color = (['red', 'blue', 'green', 'yellow', 'purple', 'orange'] as BubbleColorId[])[
            this.shotsLeft % 6
          ];
          this.score += 250;
          const fx = 90 + Math.random() * (BOARD_W - 180);
          const fy = 120 + Math.random() * 260;
          this.spawnPopParticles(fx, fy, color, 14);
          this.addPopup(fx, fy, '+250', '#fef08a');
          sound.playDropScore(this.shotsLeft);
          this.bonusTimer = 0.095;
          this.emitHud();
        } else {
          this.inBonusCascade = false;
          this.pendingFinish = 'CLEAR';
          this.finishDelay = 0.45;
        }
      }
    }

    // Delayed win/loss finish so player sees the final pops settle
    if (this.pendingFinish) {
      this.finishDelay -= dt;
      if (this.finishDelay <= 0 && this.falling.length === 0) {
        const type = this.pendingFinish;
        this.pendingFinish = null;
        if (type === 'CLEAR') this.triggerWin();
        else this.triggerGameOver();
      } else if (this.finishDelay <= -0.9) {
        const type = this.pendingFinish;
        this.pendingFinish = null;
        if (type === 'CLEAR') this.triggerWin();
        else this.triggerGameOver();
      }
    }

    // Update projectile with 8 sub-steps to guarantee ZERO tunneling
    if (this.projectile) {
      const p = this.projectile;
      const subSteps = 8;
      const sdt = dt / subSteps;
      const minX = WALL_PAD + BUBBLE_R;
      const maxX = BOARD_W - WALL_PAD - BUBBLE_R;
      const hitDist = BUBBLE_R * 1.76;

      let resolved = false;
      for (let s = 0; s < subSteps; s++) {
        p.x += p.vx * sdt;
        p.y += p.vy * sdt;

        if (p.x <= minX) {
          p.x = minX + (minX - p.x);
          p.vx = Math.abs(p.vx);
          sound.playBounce();
        } else if (p.x >= maxX) {
          p.x = maxX - (p.x - maxX);
          p.vx = -Math.abs(p.vx);
          sound.playBounce();
        }

        if (p.special === 'fireball') {
          // Pierce straight through every bubble along the flaming path!
          for (const [k, b] of Array.from(this.grid.entries())) {
            if (p.hitIds.has(b.id)) continue;
            const pos = gridToWorld(b.row, b.col);
            if (Math.hypot(p.x - pos.x, p.y - (pos.y + this.ceilingOffset)) <= BUBBLE_R * 1.9) {
              p.hitIds.add(b.id);
              this.grid.delete(k);
              this.score += 100;
              this.spawnPopParticles(pos.x, pos.y + this.ceilingOffset, 'fire', 12);
              sound.playPop(Math.min(6, p.hitIds.size), 2);
              this.shakeMag = Math.max(this.shakeMag, 4.5);
            }
          }
          if (p.y <= CEILING_Y + BUBBLE_R + this.ceilingOffset) {
            sound.playExplosion();
            this.spawnPopParticles(p.x, p.y, 'fire', 18);
            this.projectile = null;
            this.combo++;
            this.detachFloatingBubbles();
            this.missCounter = 0;
            this.afterTurnResolved();
            resolved = true;
            break;
          }
        } else {
          // Standard / Bomb / Rainbow collision
          if (p.y <= CEILING_Y + BUBBLE_R + this.ceilingOffset) {
            p.y = CEILING_Y + BUBBLE_R + this.ceilingOffset;
            this.projectile = null;
            this.snapProjectileAndResolve(p);
            resolved = true;
            break;
          }

          let collided = false;
          for (const b of this.grid.values()) {
            const pos = gridToWorld(b.row, b.col);
            if (Math.hypot(p.x - pos.x, p.y - (pos.y + this.ceilingOffset)) <= hitDist) {
              collided = true;
              break;
            }
          }
          if (collided) {
            this.projectile = null;
            this.snapProjectileAndResolve(p);
            resolved = true;
            break;
          }
        }
      }

      if (!resolved && this.projectile) {
        this.projectile.trail.push({ x: p.x, y: p.y, alpha: 1 });
        if (this.projectile.trail.length > 10) {
          this.projectile.trail.shift();
        }
        for (const t of this.projectile.trail) {
          t.alpha = Math.max(0, t.alpha - dt * 6);
        }
      }
    }

    // Update falling detached bubbles (bounce into bottom bonus score cups!)
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i];
      f.vy += 1280 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;

      if (f.x < WALL_PAD + BUBBLE_R) {
        f.x = WALL_PAD + BUBBLE_R;
        f.vx = Math.abs(f.vx) * 0.7;
      } else if (f.x > BOARD_W - WALL_PAD - BUBBLE_R) {
        f.x = BOARD_W - WALL_PAD - BUBBLE_R;
        f.vx = -Math.abs(f.vx) * 0.7;
      }

      if (f.y >= BOARD_H - 36) {
        const cup = this.cups.find((c) => f.x >= c.x && f.x <= c.x + c.width) ?? this.cups[2];
        if (cup) {
          cup.flash = 1;
          this.score += cup.value;
          this.addPopup(f.x, BOARD_H - 52, `+${cup.value}`, '#fde047', undefined, 0.85);
          sound.playDropScore(this.dropScoreCount++);
        }
        this.spawnPopParticles(f.x, BOARD_H - 34, f.color, 7);
        this.falling.splice(i, 1);
      }
    }

    for (const c of this.cups) {
      c.flash = Math.max(0, c.flash - dt * 3.5);
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.alpha = 1 - pt.life / pt.maxLife;
      pt.radius = Math.max(0.8, pt.radius - dt * 3.2);
    }

    // Update shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.radius += (sw.maxRadius - sw.radius) * Math.min(1, dt * 11);
      sw.alpha -= dt * 3.2;
      if (sw.alpha <= 0.02) {
        this.shockwaves.splice(i, 1);
      }
    }

    // Update floating score popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life += dt;
      pop.y += pop.vy * dt;
      pop.vy *= 0.94;
      if (pop.life >= pop.maxLife) {
        this.popups.splice(i, 1);
      }
    }

    this.renderFrame(ctx);
  }

  private renderFrame(ctx: CanvasRenderingContext2D): void {
    const shakeX = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    const shakeY = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;

    renderGame(ctx, {
      time: this.time,
      bubbles: Array.from(this.grid.values()),
      projectile: this.projectile,
      falling: this.falling,
      particles: this.particles,
      shockwaves: this.shockwaves,
      popups: this.popups,
      cups: this.cups,
      currentColor: this.currentColor,
      nextColor: this.nextColor,
      activeBooster: this.activeBooster,
      aimAngle: this.aimAngle,
      aimPreview: this.computeAimPreview(),
      showAim: this.showAim || this.screen === 'PLAYING',
      recoil: this.recoil,
      swapAnim: this.swapAnim,
      shakeX,
      shakeY,
      dangerLevel: this.getDangerLevel(),
      ceilingOffset: this.ceilingOffset,
      pieceShape: this.progress.pieceShape,
      colorAssist: this.progress.colorAssist,
      mode: this.mode,
      missCounter: this.missCounter,
      missLimit: this.missLimit,
      isTitleAmbient:
        this.screen === 'TITLE_MENU' ||
        this.screen === 'LEVEL_SELECT' ||
        (this.screen === 'SETTINGS' &&
          (this.returnScreen === 'TITLE_MENU' || this.returnScreen === 'LEVEL_SELECT')),
    });
  }

  private emitHud(): void {
    const def = LEVELS[(this.levelId - 1) % LEVELS.length];
    const totalStars = Object.values(this.progress.levelStars).reduce((a, b) => a + b, 0);
    const bestScore =
      this.mode === 'ENDLESS'
        ? Math.max(this.progress.bestEndlessScore, this.score)
        : Math.max(this.progress.levelHighScores[this.levelId] ?? 0, this.score);

    this.onHudChange({
      screen: this.screen,
      mode: this.mode,
      levelId: this.levelId,
      levelName: this.mode === 'ENDLESS' ? `Endless Wave ${this.endlessWave}` : def.name,
      score: this.score,
      bestScore,
      shotsLeft: this.shotsLeft,
      maxShots: this.maxShots,
      combo: this.combo,
      bubblesRemaining: this.grid.size,
      boosters: { ...this.boosters },
      activeBooster: this.activeBooster,
      missCounter: this.missCounter,
      missLimit: this.missLimit,
      endlessWave: this.endlessWave,
      dangerLevel: this.getDangerLevel(),
      earnedStars: this.earnedStars,
      starScores: def.starScores,
      isNewBest: this.isNewBest,
      currentColor: this.currentColor,
      nextColor: this.nextColor,
      canSwap: !this.projectile && !this.isSwapping && !this.inBonusCascade,
      inBonusCascade: this.inBonusCascade,
      unlockedLevel: this.progress.unlockedLevel,
      levelStars: { ...this.progress.levelStars },
      soundEnabled: this.progress.soundEnabled,
      sfxVolume: this.progress.sfxVolume,
      musicEnabled: this.progress.musicEnabled,
      musicVolume: this.progress.musicVolume,
      pieceShape: this.progress.pieceShape,
      colorAssist: this.progress.colorAssist,
      totalStars,
    });
  }
}
