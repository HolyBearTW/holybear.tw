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

/** 以固定倍率擺放，角色大小不受武器或披風影響，超出的部分直接畫到框外。 */
export const placeCharacterFigure = (figure: CharacterFigure, scale: number, feetBottom: number): CSSProperties => ({
  position: 'absolute',
  width: figure.width * scale,
  maxWidth: 'none',
  left: `calc(50% - ${figure.centerX * scale}px)`,
  bottom: feetBottom - figure.belowFeet * scale,
});

/** 官方預設只回傳 96×96，大型武器、披風與翅膀會被切掉；改取大畫布後依實際輪廓裁切。 */
export function useFullCharacterImage(source: string | undefined) {
  const [figure, setFigure] = useState<CharacterFigure>();

  useEffect(() => {
    if (!source) return;
    let active = true;
    const url = new URL(source, window.location.href);
    url.searchParams.set('width', String(CANVAS));
    url.searchParams.set('height', String(CANVAS));
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      if (!active) return;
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
      setFigure({ src: canvas.toDataURL(), width: right - left, centerX: CENTER_X - left, belowFeet: bottom - FEET_Y });
    };
    image.onerror = () => { if (active) setFigure({ src: source, width: 96, centerX: 48, belowFeet: 10 }); };
    image.src = url.toString();
    return () => { active = false; };
  }, [source]);

  return figure;
}
