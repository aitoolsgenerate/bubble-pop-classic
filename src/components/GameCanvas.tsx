import { useEffect, useRef } from 'react';
import type { BubbleGameEngine } from '../game/engine';
import { BOARD_H, BOARD_W } from '../game/types';

interface GameCanvasProps {
  engine: BubbleGameEngine;
  interactive: boolean;
}

export function GameCanvas({ engine, interactive }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerDownRef = useRef(false);

  // Main animation loop & DPR scaling
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(BOARD_W * dpr);
      canvas.height = Math.round(BOARD_H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      engine.updateAndRender(ctx, dt);
      rafId = window.requestAnimationFrame(loop);
    };
    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [engine]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        engine.togglePause();
        return;
      }
      if (!interactive) return;

      switch (e.key) {
        case 'ArrowLeft':
        case 'a':
        case 'A':
          e.preventDefault();
          engine.adjustAim(0.055);
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          e.preventDefault();
          engine.adjustAim(-0.055);
          break;
        case 'ArrowUp':
        case 'Enter':
          e.preventDefault();
          engine.shoot();
          break;
        case ' ':
          e.preventDefault();
          engine.swapBubbles();
          break;
        case '1':
          engine.toggleBooster('bomb');
          break;
        case '2':
          engine.toggleBooster('rainbow');
          break;
        case '3':
          engine.toggleBooster('fireball');
          break;
        case 'r':
        case 'R':
          engine.restart();
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [engine, interactive]);

  const toBoardCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * BOARD_W,
      y: ((clientY - rect.top) / rect.height) * BOARD_H,
    };
  };

  return (
    <canvas
      ref={canvasRef}
      style={{ touchAction: 'none' }}
      className={`block h-full w-full select-none ${interactive ? 'cursor-crosshair' : 'cursor-default'}`}
      onContextMenu={(e) => {
        e.preventDefault();
        if (interactive) engine.swapBubbles();
      }}
      onPointerDown={(e) => {
        if (!interactive || e.button === 2) return;
        pointerDownRef.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        const pt = toBoardCoords(e.clientX, e.clientY);
        if (pt) engine.setAimFromBoardPoint(pt.x, pt.y, true);
      }}
      onPointerMove={(e) => {
        if (!interactive) return;
        const pt = toBoardCoords(e.clientX, e.clientY);
        if (pt) engine.setAimFromBoardPoint(pt.x, pt.y, true);
      }}
      onPointerUp={(e) => {
        if (!interactive || !pointerDownRef.current) return;
        pointerDownRef.current = false;
        const pt = toBoardCoords(e.clientX, e.clientY);
        if (pt) engine.handleBoardTapOrRelease(pt.x, pt.y);
      }}
      onPointerCancel={() => {
        pointerDownRef.current = false;
      }}
    />
  );
}
