import { PALETTE } from './palette.js';
import { hexToRgb, textColorFor } from './color-utils.js';
import { renderGrid } from './ui-controller.js';

// 用于颜色匹配的 RGB 数组（预先计算）
const paletteRgb = PALETTE.map((item) => ({
  code: item.code,
  ...hexToRgb(item.hex)
}));

export function processGrid(sourceImage, gridSize) {
  return new Promise((resolve) => {
    // 使用离屏 canvas 处理
    const workCanvas = document.createElement('canvas');
    const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });

    const maxDim = 960;
    const scale = Math.min(1, maxDim / Math.max(sourceImage.naturalWidth, sourceImage.naturalHeight));
    workCanvas.width = Math.max(2, Math.round(sourceImage.naturalWidth * scale));
    workCanvas.height = Math.max(2, Math.round(sourceImage.naturalHeight * scale));

    workCtx.fillStyle = '#ffffff';
    workCtx.fillRect(0, 0, workCanvas.width, workCanvas.height);
    workCtx.imageSmoothingEnabled = true;
    workCtx.imageSmoothingQuality = 'high';
    workCtx.drawImage(sourceImage, 0, 0, workCanvas.width, workCanvas.height);

    const imageData = workCtx.getImageData(0, 0, workCanvas.width, workCanvas.height);
    const pixels = imageData.data;
    const n = gridSize;
    const cellW = workCanvas.width / n;
    const cellH = workCanvas.height / n;

    const gridData = new Array(n * n);

    for (let row = 0; row < n; row++) {
      const y0 = Math.round(row * cellH);
      const y1 = Math.max(y0 + 1, Math.round((row + 1) * cellH));

      for (let col = 0; col < n; col++) {
        const x0 = Math.round(col * cellW);
        const x1 = Math.max(x0 + 1, Math.round((col + 1) * cellW));
        let r = 0, g = 0, b = 0, count = 0;

        for (let y = y0; y < y1; y++) {
          let idx = (y * workCanvas.width + x0) * 4;
          for (let x = x0; x < x1; x++) {
            r += pixels[idx];
            g += pixels[idx + 1];
            b += pixels[idx + 2];
            count++;
            idx += 4;
          }
        }

        const avgR = r / count;
        const avgG = g / count;
        const avgB = b / count;
        let bestIndex = 0;
        let bestDistance = Infinity;

        for (let p = 0; p < paletteRgb.length; p++) {
          const dr = avgR - paletteRgb[p].r;
          const dg = avgG - paletteRgb[p].g;
          const db = avgB - paletteRgb[p].b;
          const distance = dr * dr + dg * dg + db * db;
          if (distance < bestDistance) {
            bestDistance = distance;
            bestIndex = p;
          }
        }

        gridData[row * n + col] = {
          code: PALETTE[bestIndex].code,
          hex: PALETTE[bestIndex].hex,
          r: avgR,
          g: avgG,
          b: avgB
        };
      }
    }

    resolve(gridData);
  });
}