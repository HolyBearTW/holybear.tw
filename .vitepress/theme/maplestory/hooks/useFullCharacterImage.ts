import { useEffect, useState, type CSSProperties } from 'react';

const CANVAS = 500;
// 官方預設圖為 96×96，腳底在 (48, 86)；放大畫布時角色仍置中、比例不變。
const CENTER_X = CANVAS / 2;
const FEET_Y = CANVAS / 2 + 38;

export interface CharacterFigure {
  src: string;
  width: number;
  /** 身體中線到圖左緣、腳底到圖下緣的距離（原始像素）。 */
  centerX: number;
  belowFeet: number;
}

interface LoadedFigure {
  source: string;
  figure: CharacterFigure;
}

const MAX_FIGURES = 16;
const figures = new Map<string, LoadedFigure>();
const pending = new Map<string, Promise<LoadedFigure>>();

/** 以固定倍率擺放，角色大小不受武器或披風影響，超出的部分直接畫到框外。 */
export const placeCharacterFigure = (figure: CharacterFigure, scale: number, feetBottom: number): CSSProperties => ({
  position: 'absolute',
  width: figure.width * scale,
  maxWidth: 'none',
  left: `calc(50% - ${figure.centerX * scale}px)`,
  bottom: feetBottom - figure.belowFeet * scale,
});

/** 官方預設只回傳 96×96，大型武器、披風與翅膀會被切掉；改取大畫布後依實際輪廓裁切。 */
function loadFigure(source: string): Promise<LoadedFigure> {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const url = new URL(source, window.location.href);
    url.searchParams.set('width', String(CANVAS));
    url.searchParams.set('height', String(CANVAS));
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url.toString();
  })
    .then(image => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = CANVAS;
      const context = canvas.getContext('2d', { willReadFrequently: true })!;
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, 0, CANVAS, CANVAS);
      let left = CENTER_X;
      let right = CENTER_X;
      let top = FEET_Y;
      let bottom = FEET_Y;
      for (let y = 0; y < CANVAS; y++) {
        for (let x = 0; x < CANVAS; x++) {
          if (data[(y * CANVAS + x) * 4 + 3] === 0) continue;
          left = Math.min(left, x);
          right = Math.max(right, x + 1);
          top = Math.min(top, y);
          bottom = Math.max(bottom, y + 1);
        }
      }
      canvas.width = right - left;
      canvas.height = bottom - top;
      context.drawImage(image, -left, -top);
      const figure = { src: canvas.toDataURL(), width: right - left, centerX: CENTER_X - left, belowFeet: bottom - FEET_Y };
      const result = { source, figure };
      figures.set(source, result);
      if (figures.size > MAX_FIGURES) figures.delete(figures.keys().next().value!);
      return result;
    })
    .catch(() => ({ source, figure: { src: source, width: 96, centerX: 48, belowFeet: 10 } }))
    .finally(() => pending.delete(source));
}

export function useFullCharacterImage(source: string | undefined) {
  const [loaded, setLoaded] = useState(() => source ? figures.get(source) : undefined);

  useEffect(() => {
    if (!source) return;
    const cached = figures.get(source);
    if (cached) {
      // 只在掛載或切換外觀時更新使用順序。
      figures.delete(source);
      figures.set(source, cached);
      setLoaded(cached);
      return;
    }

    let request = pending.get(source);
    if (!request) {
      request = loadFigure(source);
      pending.set(source, request);
    }
    let active = true;
    request.then(result => { if (active) setLoaded(result); });
    return () => { active = false; };
  }, [source]);

  if (!source) return undefined;
  return (loaded?.source === source ? loaded : figures.get(source))?.figure;
}
