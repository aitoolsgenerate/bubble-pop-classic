import {
  BOARD_H,
  BOARD_W,
  BUBBLE_COLORS,
  BUBBLE_R,
  CEILING_Y,
  DANGER_Y,
  NEXT_BUBBLE_X,
  NEXT_BUBBLE_Y,
  SHOOTER_X,
  SHOOTER_Y,
  WALL_PAD,
  gridToWorld,
  type BonusCup,
  type BubbleColorId,
  type FallingBubble,
  type GridBubble,
  type Particle,
  type PieceShape,
  type ProjectileBubble,
  type ScorePopup,
  type Shockwave,
  type SpecialKind,
} from './types';

export interface AimPreview {
  points: Array<{ x: number; y: number }>;
  snapTarget: { x: number; y: number } | null;
}

export interface RenderState {
  time: number;
  bubbles: GridBubble[];
  projectile: ProjectileBubble | null;
  falling: FallingBubble[];
  particles: Particle[];
  shockwaves: Shockwave[];
  popups: ScorePopup[];
  cups: BonusCup[];
  currentColor: BubbleColorId;
  nextColor: BubbleColorId;
  activeBooster: SpecialKind | null;
  aimAngle: number;
  aimPreview: AimPreview | null;
  showAim: boolean;
  recoil: number; // 0..1 launcher kick
  swapAnim: number; // 0..1
  shakeX: number;
  shakeY: number;
  dangerLevel: number;
  ceilingOffset: number;
  pieceShape: PieceShape;
  colorAssist: boolean;
  mode: 'LEVELS' | 'ENDLESS';
  missCounter: number;
  missLimit: number;
  isTitleAmbient: boolean;
}

interface BokehMote {
  x: number;
  y: number;
  r: number;
  speed: number;
  alpha: number;
  phase: number;
}

const BOKEH_MOTES: BokehMote[] = Array.from({ length: 24 }, (_, i) => ({
  x: ((i * 97) % BOARD_W) + 12,
  y: ((i * 151) % BOARD_H) + 10,
  r: 10 + (i % 5) * 11,
  speed: 8 + (i % 4) * 5,
  alpha: 0.03 + (i % 4) * 0.018,
  phase: i * 1.37,
}));

function drawGlyph(
  ctx: CanvasRenderingContext2D,
  glyph: string,
  x: number,
  y: number,
  r: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();

  const s = r * 0.36;
  switch (glyph) {
    case 'heart':
      ctx.moveTo(0, s * 0.85);
      ctx.bezierCurveTo(-s * 1.25, s * 0.1, -s * 1.1, -s * 0.9, 0, -s * 0.3);
      ctx.bezierCurveTo(s * 1.1, -s * 0.9, s * 1.25, s * 0.1, 0, s * 0.85);
      break;
    case 'diamond':
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.85, 0);
      ctx.lineTo(0, s);
      ctx.lineTo(-s * 0.85, 0);
      ctx.closePath();
      break;
    case 'star': {
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? s * 1.05 : s * 0.48;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      break;
    }
    case 'drop':
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * 0.95, 0, s * 0.85, s * 0.95, 0, s * 0.95);
      ctx.bezierCurveTo(-s * 0.85, s * 0.95, -s * 0.95, 0, 0, -s);
      break;
    case 'leaf':
      ctx.moveTo(-s * 0.8, s * 0.8);
      ctx.quadraticCurveTo(-s * 0.7, -s * 0.75, s * 0.85, -s * 0.85);
      ctx.quadraticCurveTo(s * 0.7, s * 0.75, -s * 0.8, s * 0.8);
      break;
    case 'ring':
      ctx.arc(0, 0, s * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    default:
      break;
  }
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function traceRoundedPolygon(
  ctx: CanvasRenderingContext2D,
  pts: Array<{ x: number; y: number }>,
  cornerRadius: number
): void {
  const n = pts.length;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];

    const v1x = prev.x - curr.x;
    const v1y = prev.y - curr.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const l1 = Math.hypot(v1x, v1y) || 1;
    const l2 = Math.hypot(v2x, v2y) || 1;
    const rad = Math.min(cornerRadius, l1 * 0.36, l2 * 0.36);

    const p1x = curr.x + (v1x / l1) * rad;
    const p1y = curr.y + (v1y / l1) * rad;
    const p2x = curr.x + (v2x / l2) * rad;
    const p2y = curr.y + (v2y / l2) * rad;

    if (i === 0) ctx.moveTo(p1x, p1y);
    else ctx.lineTo(p1x, p1y);
    ctx.quadraticCurveTo(curr.x, curr.y, p2x, p2y);
  }
  ctx.closePath();
}

export function tracePieceShape(
  ctx: CanvasRenderingContext2D,
  shape: PieceShape,
  r: number
): void {
  switch (shape) {
    case 'triangle': {
      const hr = r * 1.07;
      const pts = [
        { x: 0, y: -hr * 0.96 },
        { x: hr * 0.92, y: hr * 0.72 },
        { x: -hr * 0.92, y: hr * 0.72 },
      ];
      traceRoundedPolygon(ctx, pts, r * 0.28);
      break;
    }
    case 'star': {
      const pts: Array<{ x: number; y: number }> = [];
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r * 1.08 : r * 0.56;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        pts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad + r * 0.04 });
      }
      traceRoundedPolygon(ctx, pts, r * 0.14);
      break;
    }
    case 'box': {
      const s = r * 0.87;
      const pts = [
        { x: -s, y: -s },
        { x: s, y: -s },
        { x: s, y: s },
        { x: -s, y: s },
      ];
      traceRoundedPolygon(ctx, pts, r * 0.32);
      break;
    }
    case 'ball':
    case 'bubble':
    default:
      ctx.beginPath();
      ctx.arc(0, 0, r - 0.6, 0, Math.PI * 2);
      break;
  }
}

export function drawGlossyBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  colorId: BubbleColorId,
  options?: {
    scale?: number;
    flash?: number;
    shape?: PieceShape;
    colorAssist?: boolean;
    alpha?: number;
    shadow?: boolean;
  }
): void {
  const palette = BUBBLE_COLORS[colorId];
  const scale = options?.scale ?? 1;
  const flash = options?.flash ?? 0;
  const alpha = options?.alpha ?? 1;
  const shape: PieceShape = options?.shape ?? 'bubble';

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  if (scale !== 1) ctx.scale(scale, scale);

  // Grounded drop shadow matching silhouette
  if (options?.shadow !== false) {
    ctx.save();
    ctx.translate(1.5, 3);
    tracePieceShape(ctx, shape, r * 0.97);
    ctx.fillStyle = 'rgba(2, 10, 28, 0.36)';
    ctx.fill();
    ctx.restore();
  }

  // Base body fill
  const bodyGrad =
    shape === 'ball'
      ? ctx.createRadialGradient(-r * 0.34, -r * 0.38, r * 0.05, 0, 0, r * 1.05)
      : ctx.createRadialGradient(-r * 0.3, -r * 0.34, r * 0.08, 0, 0, r * 1.08);

  if (shape === 'ball') {
    bodyGrad.addColorStop(0, '#ffffff');
    bodyGrad.addColorStop(0.18, palette.light);
    bodyGrad.addColorStop(0.45, palette.base);
    bodyGrad.addColorStop(0.86, palette.dark);
    bodyGrad.addColorStop(1, '#090d16');
  } else {
    bodyGrad.addColorStop(0, palette.light);
    bodyGrad.addColorStop(0.34, palette.base);
    bodyGrad.addColorStop(0.8, palette.dark);
    bodyGrad.addColorStop(1, palette.rim);
  }

  tracePieceShape(ctx, shape, r);
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Crisp subtle edge rim so packed clusters stay distinctly legible
  ctx.lineWidth = shape === 'bubble' ? 1.25 : 1.5;
  ctx.strokeStyle = shape === 'ball' ? 'rgba(0,0,0,0.38)' : 'rgba(0, 0, 0, 0.28)';
  ctx.stroke();

  if (shape === 'box') {
    // Inner chamfered bevel jewel cube frame
    ctx.save();
    tracePieceShape(ctx, 'box', r * 0.72);
    const bevelGrad = ctx.createLinearGradient(-r * 0.6, -r * 0.6, r * 0.6, r * 0.6);
    bevelGrad.addColorStop(0, 'rgba(255,255,255,0.42)');
    bevelGrad.addColorStop(0.48, 'rgba(255,255,255,0.06)');
    bevelGrad.addColorStop(1, 'rgba(0,0,0,0.2)');
    ctx.fillStyle = bevelGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Diagonal glass sheen
    ctx.translate(-r * 0.24, -r * 0.34);
    ctx.rotate(-0.45);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.38, r * 0.14, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.fill();
    ctx.restore();
  } else if (shape === 'triangle') {
    // Inner bevel facet highlight
    ctx.save();
    ctx.translate(0, r * 0.08);
    tracePieceShape(ctx, 'triangle', r * 0.68);
    const innerGrad = ctx.createLinearGradient(0, -r * 0.7, 0, r * 0.6);
    innerGrad.addColorStop(0, 'rgba(255,255,255,0.5)');
    innerGrad.addColorStop(0.6, 'rgba(255,255,255,0.06)');
    innerGrad.addColorStop(1, 'rgba(0,0,0,0.18)');
    ctx.fillStyle = innerGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();

    // Top gem glint
    ctx.beginPath();
    ctx.arc(-r * 0.14, -r * 0.26, r * 0.14, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.fill();
  } else if (shape === 'star') {
    // Inner radiant star sheen
    ctx.save();
    tracePieceShape(ctx, 'star', r * 0.64);
    const innerGrad = ctx.createRadialGradient(-r * 0.18, -r * 0.22, r * 0.05, 0, 0, r * 0.64);
    innerGrad.addColorStop(0, 'rgba(255,255,255,0.72)');
    innerGrad.addColorStop(0.55, 'rgba(255,255,255,0.18)');
    innerGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = innerGrad;
    ctx.fill();
    ctx.restore();

    // Subtle crisp bright top rim
    ctx.beginPath();
    ctx.arc(-r * 0.16, -r * 0.34, r * 0.12, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.fill();
  } else if (shape === 'ball') {
    // Classic billiard / sport glossy ball look with soft bright core circle + polished stripe sheen
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r - 1.2, 0, Math.PI * 2);
    ctx.clip();

    // Subtle curved equatorial sheen band
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.12, r * 1.15, r * 0.44, -0.18, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fill();

    // Crisp glossy highlight pill
    ctx.translate(-r * 0.28, -r * 0.36);
    ctx.rotate(-0.62);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.34, r * 0.16, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fill();
    ctx.restore();

    // Classic glossy ball inset white disc
    ctx.beginPath();
    ctx.arc(0, r * 0.04, r * 0.36, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx.stroke();

    // Small colored core dot inside the disc (or glyph when assist on)
    if (!options?.colorAssist) {
      ctx.beginPath();
      ctx.arc(0, r * 0.04, r * 0.14, 0, Math.PI * 2);
      ctx.fillStyle = palette.base;
      ctx.fill();
    }
  } else {
    // Classic translucent Bubble
    const caustic = ctx.createRadialGradient(0, r * 0.56, r * 0.05, 0, r * 0.52, r * 0.65);
    caustic.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    caustic.addColorStop(0.55, 'rgba(255, 255, 255, 0.10)');
    caustic.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.beginPath();
    ctx.arc(0, 0, r - 2.2, 0, Math.PI * 2);
    ctx.fillStyle = caustic;
    ctx.fill();

    // Top-left glossy curved pill specular highlight
    ctx.save();
    ctx.translate(-r * 0.32, -r * 0.35);
    ctx.rotate(-0.68);
    const specGrad = ctx.createLinearGradient(0, -r * 0.22, 0, r * 0.22);
    specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    specGrad.addColorStop(1, 'rgba(255, 255, 255, 0.22)');
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.34, r * 0.18, 0, 0, Math.PI * 2);
    ctx.fillStyle = specGrad;
    ctx.fill();
    ctx.restore();

    // Secondary pinpoint glint
    ctx.beginPath();
    ctx.arc(-r * 0.54, -r * 0.02, r * 0.095, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.fill();

    // Bottom right soft crescent rim light
    ctx.beginPath();
    ctx.arc(0, 0, r - 2.6, Math.PI * 0.15, Math.PI * 0.48);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  if (options?.colorAssist) {
    drawGlyph(ctx, palette.glyph, 0, shape === 'triangle' ? r * 0.18 : r * 0.04, r);
  }

  // Impact white flash
  if (flash > 0.01) {
    tracePieceShape(ctx, shape, r);
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.85, flash)})`;
    ctx.fill();
  }

  ctx.restore();
}

export function drawSpecialBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  kind: SpecialKind,
  time: number
): void {
  ctx.save();
  ctx.translate(x, y);

  if (kind === 'bomb') {
    const pulse = 1 + Math.sin(time * 9) * 0.05;
    ctx.scale(pulse, pulse);

    // Outer fiery aura
    const aura = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 1.45);
    aura.addColorStop(0, 'rgba(255, 115, 20, 0.55)');
    aura.addColorStop(1, 'rgba(255, 60, 0, 0)');
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
    ctx.fillStyle = aura;
    ctx.fill();

    // Iron bomb sphere
    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.32, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#64748b');
    grad.addColorStop(0.35, '#1e293b');
    grad.addColorStop(0.85, '#090d16');
    grad.addColorStop(1, '#ef4444');
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,140,40,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Bomb band
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2);
    ctx.fillStyle = '#dc2626';
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Fuse spark
    const sx = r * 0.38;
    const sy = -r * 0.85;
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.72);
    ctx.quadraticCurveTo(r * 0.22, -r * 1.15, sx, sy);
    ctx.stroke();

    const sparkR = 4 + Math.sin(time * 24) * 2.2;
    ctx.beginPath();
    ctx.arc(sx, sy, sparkR, 0, Math.PI * 2);
    ctx.fillStyle = '#fef08a';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx, sy, sparkR * 1.6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.5)';
    ctx.fill();
  } else if (kind === 'rainbow') {
    const aura = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 1.42);
    aura.addColorStop(0, 'rgba(255,255,255,0.65)');
    aura.addColorStop(1, 'rgba(125,211,252,0)');
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.42, 0, Math.PI * 2);
    ctx.fillStyle = aura;
    ctx.fill();

    ctx.save();
    ctx.rotate(time * 2.2);
    const segColors = ['#ef2b3d', '#ff7614', '#ffca18', '#19c956', '#1e88ff', '#a938ff'];
    segColors.forEach((c, i) => {
      const a0 = (i * Math.PI * 2) / segColors.length;
      const a1 = ((i + 1) * Math.PI * 2) / segColors.length;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, a0, a1);
      ctx.closePath();
      ctx.fillStyle = c;
      ctx.fill();
    });
    ctx.restore();

    // Inner white sheen & glossy overlay
    const gloss = ctx.createRadialGradient(-r * 0.3, -r * 0.32, r * 0.08, 0, 0, r);
    gloss.addColorStop(0, 'rgba(255,255,255,0.85)');
    gloss.addColorStop(0.35, 'rgba(255,255,255,0.18)');
    gloss.addColorStop(0.8, 'rgba(0,0,0,0.12)');
    gloss.addColorStop(1, 'rgba(255,255,255,0.55)');
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = gloss;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.stroke();

    // Star emblem
    drawGlyph(ctx, 'star', 0, 0, r * 1.15);
  } else {
    // Fireball
    const pulse = 1 + Math.sin(time * 16) * 0.06;
    ctx.scale(pulse, pulse);

    const aura = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.55);
    aura.addColorStop(0, 'rgba(255, 240, 120, 0.8)');
    aura.addColorStop(0.5, 'rgba(255, 110, 20, 0.5)');
    aura.addColorStop(1, 'rgba(255, 40, 0, 0)');
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
    ctx.fillStyle = aura;
    ctx.fill();

    const grad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#fffef0');
    grad.addColorStop(0.35, '#fde047');
    grad.addColorStop(0.7, '#f97316');
    grad.addColorStop(1, '#b91c1c');
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#fff7ed';
    ctx.stroke();

    // Swirling flame arcs
    ctx.save();
    ctx.rotate(-time * 5);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, a, a + 1.0);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

export function renderGame(ctx: CanvasRenderingContext2D, state: RenderState): void {
  const { time, shakeX, shakeY } = state;

  ctx.save();
  ctx.translate(shakeX, shakeY);

  // 1. Vibrant classic sapphire sky-arcade backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, BOARD_H);
  bg.addColorStop(0, '#07224d');
  bg.addColorStop(0.35, '#0c3673');
  bg.addColorStop(0.76, '#1554a6');
  bg.addColorStop(1, '#092759');
  ctx.fillStyle = bg;
  ctx.fillRect(-10, -10, BOARD_W + 20, BOARD_H + 20);

  // Luminous radial spotlight right behind the shooter (matches classic Play Store screenshots!)
  const spot = ctx.createRadialGradient(SHOOTER_X, SHOOTER_Y + 12, 18, SHOOTER_X, SHOOTER_Y, 270);
  spot.addColorStop(0, 'rgba(96, 210, 255, 0.42)');
  spot.addColorStop(0.45, 'rgba(37, 130, 235, 0.16)');
  spot.addColorStop(1, 'rgba(10, 40, 90, 0)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, BOARD_W, BOARD_H);

  // Subtle floating sunbeams behind grid
  ctx.save();
  ctx.translate(SHOOTER_X, BOARD_H + 40);
  const rays = 12;
  for (let i = 0; i < rays; i++) {
    const a = -Math.PI + (i / rays) * Math.PI + Math.sin(time * 0.2) * 0.03;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, BOARD_H * 1.3, a, a + Math.PI / (rays * 2.2));
    ctx.closePath();
    ctx.fillStyle = 'rgba(186, 230, 253, 0.032)';
    ctx.fill();
  }
  ctx.restore();

  // Gentle drifting bokeh motes
  for (const m of BOKEH_MOTES) {
    const my = ((m.y - time * m.speed) % (BOARD_H + 60) + (BOARD_H + 60)) % (BOARD_H + 60) - 30;
    const mx = m.x + Math.sin(time * 0.6 + m.phase) * 8;
    ctx.beginPath();
    ctx.arc(mx, my, m.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(186, 230, 253, ${m.alpha})`;
    ctx.fill();
  }

  // Side wall rails
  ctx.fillStyle = 'rgba(125, 211, 252, 0.12)';
  ctx.fillRect(0, 0, WALL_PAD - 2, BOARD_H);
  ctx.fillRect(BOARD_W - (WALL_PAD - 2), 0, WALL_PAD - 2, BOARD_H);
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(WALL_PAD - 2, 0);
  ctx.lineTo(WALL_PAD - 2, BOARD_H);
  ctx.moveTo(BOARD_W - (WALL_PAD - 2), 0);
  ctx.lineTo(BOARD_W - (WALL_PAD - 2), BOARD_H);
  ctx.stroke();

  // Ceiling metallic bar (lowers slightly if Endless mode push-offset is animating)
  const ceilBarY = CEILING_Y + state.ceilingOffset;
  if (ceilBarY > 0) {
    const barGrad = ctx.createLinearGradient(0, 0, 0, ceilBarY + 2);
    barGrad.addColorStop(0, '#0f172a');
    barGrad.addColorStop(0.7, '#334155');
    barGrad.addColorStop(1, '#7dd3fc');
    ctx.fillStyle = barGrad;
    ctx.fillRect(0, 0, BOARD_W, Math.max(8, ceilBarY + 2));
  }

  // Subtle danger line warning (only strongly visible when bubbles get low!)
  if (!state.isTitleAmbient) {
    const pulse = 0.5 + 0.5 * Math.sin(time * (state.dangerLevel === 2 ? 9 : 4));
    const lineAlpha =
      state.dangerLevel === 2 ? 0.55 + pulse * 0.4 : state.dangerLevel === 1 ? 0.35 + pulse * 0.2 : 0.14;
    ctx.save();
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = state.dangerLevel === 2 ? 2.5 : 1.5;
    ctx.strokeStyle =
      state.dangerLevel === 2
        ? `rgba(248, 113, 113, ${lineAlpha})`
        : state.dangerLevel === 1
          ? `rgba(251, 191, 36, ${lineAlpha})`
          : `rgba(186, 230, 253, ${lineAlpha})`;
    ctx.beginPath();
    ctx.moveTo(WALL_PAD, DANGER_Y);
    ctx.lineTo(BOARD_W - WALL_PAD, DANGER_Y);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Aim trajectory line with bank-shot reflection dots (drawn under shooter & bubbles)
  if (!state.isTitleAmbient && state.showAim && state.aimPreview && state.aimPreview.points.length >= 2) {
    const pts = state.aimPreview.points;
    const dotColor =
      state.activeBooster === 'bomb'
        ? '#fb923c'
        : state.activeBooster === 'fireball'
          ? '#fde047'
          : state.activeBooster === 'rainbow'
            ? '#ffffff'
            : BUBBLE_COLORS[state.currentColor].light;

    const spacing = 19;
    const dashOffset = (time * 58) % spacing;

    ctx.save();
    for (let s = 0; s < pts.length - 1; s++) {
      const a = pts[s];
      const b = pts[s + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const segLen = Math.hypot(dx, dy);
      if (segLen < 1) continue;
      const ux = dx / segLen;
      const uy = dy / segLen;

      for (let d = dashOffset; d < segLen - 4; d += spacing) {
        const px = a.x + ux * d;
        const py = a.y + uy * d;
        if (s === 0 && d < 28) continue;

        // Glow under dot
        ctx.beginPath();
        ctx.arc(px, py, 5.2, 0, Math.PI * 2);
        ctx.fillStyle =
          state.activeBooster === 'rainbow'
            ? `hsla(${(d * 2 + time * 180) % 360}, 95%, 68%, 0.42)`
            : 'rgba(2, 12, 34, 0.36)';
        ctx.fill();

        // Crisp dot
        ctx.beginPath();
        ctx.arc(px, py, 3.6, 0, Math.PI * 2);
        ctx.fillStyle =
          state.activeBooster === 'rainbow'
            ? `hsl(${(d * 2 + time * 180) % 360}, 95%, 72%)`
            : dotColor;
        ctx.fill();
      }
    }

    // Ghost landing outline matching active piece shape
    if (state.aimPreview.snapTarget && state.activeBooster !== 'fireball') {
      const { x, y } = state.aimPreview.snapTarget;
      ctx.save();
      ctx.translate(x, y);
      tracePieceShape(ctx, state.pieceShape, BUBBLE_R - 1.5);
      ctx.strokeStyle = dotColor;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([5, 4]);
      ctx.globalAlpha = 0.82;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // 3. Bonus score cups along the bottom floor (classic reward for floating drops!)
  if (!state.isTitleAmbient) {
    const cupTop = BOARD_H - 36;
    for (const cup of state.cups) {
      const flash = Math.max(0, cup.flash);
      ctx.save();
      const grad = ctx.createLinearGradient(cup.x, cupTop, cup.x, BOARD_H);
      grad.addColorStop(
        0,
        flash > 0 ? `rgba(250, 204, 21, ${0.28 + flash * 0.45})` : 'rgba(15, 23, 42, 0.36)'
      );
      grad.addColorStop(
        1,
        flash > 0 ? `rgba(251, 146, 60, ${0.42 + flash * 0.45})` : 'rgba(7, 26, 62, 0.65)'
      );
      ctx.fillStyle = grad;
      ctx.fillRect(cup.x + 2, cupTop, cup.width - 4, 34);

      ctx.strokeStyle = flash > 0 ? 'rgba(254, 240, 138, 0.9)' : 'rgba(125, 211, 252, 0.25)';
      ctx.lineWidth = flash > 0 ? 2 : 1;
      ctx.strokeRect(cup.x + 2, cupTop, cup.width - 4, 34);

      ctx.fillStyle = flash > 0 ? '#fef9c3' : 'rgba(224, 242, 254, 0.72)';
      ctx.font = '700 13px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(cup.value), cup.x + cup.width / 2, cupTop + 18);
      ctx.restore();
    }
  }

  // 4. Grid bubbles
  for (const b of state.bubbles) {
    const pos = gridToWorld(b.row, b.col);
    const bx = pos.x + b.ox;
    const by = pos.y + b.oy + state.ceilingOffset;
    drawGlossyBubble(ctx, bx, by, BUBBLE_R, b.color, {
      scale: b.scale,
      flash: b.flash,
      shape: state.pieceShape,
      colorAssist: state.colorAssist,
    });
  }

  // 5. Detached falling bubbles
  for (const f of state.falling) {
    drawGlossyBubble(ctx, f.x, f.y, BUBBLE_R, f.color, {
      shape: state.pieceShape,
      colorAssist: state.colorAssist,
      shadow: false,
    });
  }

  // 6. Active projectile & luminous trail
  if (state.projectile) {
    const p = state.projectile;
    // Draw glowing trail
    for (let i = 0; i < p.trail.length; i++) {
      const t = p.trail[i];
      const frac = i / Math.max(1, p.trail.length);
      ctx.beginPath();
      ctx.arc(t.x, t.y, BUBBLE_R * (0.28 + frac * 0.56), 0, Math.PI * 2);
      if (p.special === 'fireball') {
        ctx.fillStyle = `rgba(255, ${Math.floor(90 + frac * 145)}, 20, ${t.alpha * 0.65})`;
      } else if (p.special === 'rainbow') {
        ctx.fillStyle = `hsla(${(i * 38 + time * 300) % 360}, 95%, 65%, ${t.alpha * 0.45})`;
      } else if (p.special === 'bomb') {
        ctx.fillStyle = `rgba(251, 146, 60, ${t.alpha * 0.45})`;
      } else {
        const pal = BUBBLE_COLORS[p.color];
        ctx.fillStyle = pal.glow.replace('0.55', String((t.alpha * 0.34).toFixed(2)));
      }
      ctx.fill();
    }

    if (p.special) {
      drawSpecialBubble(ctx, p.x, p.y, BUBBLE_R, p.special, time);
    } else {
      drawGlossyBubble(ctx, p.x, p.y, BUBBLE_R, p.color, {
        shape: state.pieceShape,
        colorAssist: state.colorAssist,
      });
    }
  }

  // 7. Ornate launcher ring + swap reserve bubble
  if (!state.isTitleAmbient) {
    // Endless countdown pips sitting neatly just right of the launcher
    if (state.mode === 'ENDLESS') {
      const pipStartX = SHOOTER_X + 60;
      const pipY = SHOOTER_Y + 20;
      const remaining = Math.max(0, state.missLimit - state.missCounter);
      for (let i = 0; i < state.missLimit; i++) {
        ctx.beginPath();
        ctx.arc(pipStartX + i * 11, pipY, 3.6, 0, Math.PI * 2);
        if (i < remaining) {
          ctx.fillStyle = remaining <= 2 ? '#fb7185' : '#bae6fd';
        } else {
          ctx.fillStyle = 'rgba(255,255,255,0.16)';
        }
        ctx.fill();
      }
    }

    // Reserve next bubble pedestal
    ctx.save();
    ctx.beginPath();
    ctx.arc(NEXT_BUBBLE_X, NEXT_BUBBLE_Y, 21, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8, 28, 66, 0.72)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.42)';
    ctx.stroke();

    // Small curved swap arrows between reserve & main shooter
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc((NEXT_BUBBLE_X + SHOOTER_X) / 2, SHOOTER_Y + 8, 16, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.restore();

    // Main shooter base ring + directional arrow
    const recoilOffset = state.recoil * 9;
    const rx = SHOOTER_X - Math.cos(state.aimAngle) * recoilOffset;
    const ry = SHOOTER_Y + Math.sin(state.aimAngle) * recoilOffset;

    ctx.save();
    ctx.translate(SHOOTER_X, SHOOTER_Y);

    // Outer metallic halo
    const ringGrad = ctx.createRadialGradient(0, 0, 26, 0, 0, 42);
    ringGrad.addColorStop(0, 'rgba(125, 211, 252, 0.14)');
    ringGrad.addColorStop(0.6, 'rgba(14, 165, 233, 0.22)');
    ringGrad.addColorStop(1, 'rgba(186, 230, 253, 0.55)');
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.fillStyle = ringGrad;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.58)';
    ctx.stroke();

    // Rotating pointer chevron showing launch angle
    ctx.save();
    ctx.rotate(-state.aimAngle + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -49);
    ctx.lineTo(-9, -35);
    ctx.lineTo(9, -35);
    ctx.closePath();
    ctx.fillStyle = '#e0f2fe';
    ctx.fill();
    ctx.strokeStyle = '#0369a1';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
    ctx.restore();

    // Swap interpolation positions
    const t = state.swapAnim;
    const smoothT = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const mainX = rx + (NEXT_BUBBLE_X - rx) * smoothT;
    const mainY = ry + (NEXT_BUBBLE_Y - ry) * smoothT - Math.sin(smoothT * Math.PI) * 18;
    const nextX = NEXT_BUBBLE_X + (rx - NEXT_BUBBLE_X) * smoothT;
    const nextY = NEXT_BUBBLE_Y + (ry - NEXT_BUBBLE_Y) * smoothT + Math.sin(smoothT * Math.PI) * 12;

    if (!state.projectile || state.projectile.bonusFirework) {
      if (state.activeBooster) {
        drawSpecialBubble(ctx, mainX, mainY, BUBBLE_R, state.activeBooster, time);
      } else {
        drawGlossyBubble(ctx, mainX, mainY, BUBBLE_R, state.currentColor, {
          scale: 1 - smoothT * 0.25,
          shape: state.pieceShape,
          colorAssist: state.colorAssist,
        });
      }
    }

    drawGlossyBubble(ctx, nextX, nextY, BUBBLE_R * (0.68 + smoothT * 0.32), state.nextColor, {
      shape: state.pieceShape,
      colorAssist: state.colorAssist,
    });
  }

  // 8. Shockwaves
  for (const sw of state.shockwaves) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = Math.max(0, sw.alpha);
    ctx.lineWidth = sw.lineWidth;
    ctx.stroke();
    ctx.restore();
  }

  // 9. Particles
  for (const pt of state.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.alpha);
    ctx.beginPath();
    if (pt.kind === 'spark') {
      ctx.fillStyle = pt.color;
      ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.kind === 'smoke') {
      ctx.fillStyle = pt.color;
      ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = pt.color;
      ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(pt.x - pt.radius * 0.3, pt.y - pt.radius * 0.3, pt.radius * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fill();
    }
    ctx.restore();
  }

  // 10. Floating score popups
  for (const pop of state.popups) {
    const progress = pop.life / pop.maxLife;
    const alpha = progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3;
    ctx.save();
    ctx.translate(pop.x, pop.y);
    ctx.scale(pop.scale, pop.scale);
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '800 22px "Outfit", sans-serif';
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = 'rgba(4, 15, 38, 0.85)';
    ctx.strokeText(pop.text, 0, 0);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, 0, 0);

    if (pop.subtext) {
      ctx.font = '700 13px "Outfit", sans-serif';
      ctx.lineWidth = 3.5;
      ctx.strokeText(pop.subtext, 0, 20);
      ctx.fillStyle = '#fef08a';
      ctx.fillText(pop.subtext, 0, 20);
    }
    ctx.restore();
  }

  ctx.restore();
}
