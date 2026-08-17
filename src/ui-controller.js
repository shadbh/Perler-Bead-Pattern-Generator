import { textColorFor } from './color-utils.js';

let resultGrid = null;
let gridSize = 24;
let gridData = [];
const colorHexByCode = new Map(); // 将在外部设置

export function setUIReferences(elements) {
  resultGrid = elements.resultGrid;
  // 存储其他必要的 DOM 引用（如需要）
}

export function setColorMap(map) {
  colorHexByCode.clear();
  for (const [k, v] of map) {
    colorHexByCode.set(k, v);
  }
}

export function setGridSize(size) {
  gridSize = size;
}

export function renderGrid(data, size) {
  gridData = data;
  gridSize = size;
  if (!gridData.length || !resultGrid) return;

  const n = gridSize;
  const fragment = document.createDocumentFragment();

  for (let i = 0; i < gridData.length; i++) {
    const cell = document.createElement('div');
    cell.className = 'grid-cell';
    cell.style.backgroundColor = gridData[i].hex;
    cell.style.color = textColorFor(gridData[i].hex);
    cell.textContent = gridData[i].code;
    fragment.appendChild(cell);
  }

  resultGrid.style.gridTemplateColumns = 'repeat(' + n + ', 1fr)';
  resultGrid.replaceChildren(fragment);
  resultGrid.classList.remove('hidden');
  // 显示/隐藏 placeholder
  const placeholder = document.getElementById('gridPlaceholder');
  if (placeholder) placeholder.classList.add('hidden');
  // 启用导出按钮
  const exportBtn = document.getElementById('exportBtn');
  if (exportBtn) exportBtn.disabled = false;

  updateResultStats(gridData, gridSize);
  updateLabelSize(gridData, gridSize, resultGrid);
}

function updateResultStats(data, size) {
  // 类似原 updateResultStats 逻辑
  // 因为需要操作 statsBody 等，这里直接实现
  const statsPanel = document.getElementById('statsPanel');
  const statsBody = document.getElementById('statsBody');
  const statsSummary = document.getElementById('statsSummary');
  const resultMeta = document.getElementById('resultMeta');

  if (!data.length) {
    if (statsPanel) statsPanel.classList.add('hidden');
    if (statsBody) statsBody.replaceChildren();
    return;
  }

  const counts = new Map();
  data.forEach((cell) => {
    const entry = counts.get(cell.code) || { code: cell.code, hex: cell.hex, count: 0 };
    entry.count += 1;
    counts.set(cell.code, entry);
  });

  const rows = Array.from(counts.values()).sort(
    (a, b) => b.count - a.count || a.code.localeCompare(b.code)
  );
  const fragment = document.createDocumentFragment();

  rows.forEach((entry) => {
    const tr = document.createElement('tr');
    const codeCell = document.createElement('td');
    codeCell.className = 'stats-code';

    const swatch = document.createElement('span');
    swatch.className = 'stats-swatch';
    swatch.style.backgroundColor = entry.hex;

    const code = document.createElement('span');
    code.textContent = entry.code;
    codeCell.append(swatch, code);

    const countCell = document.createElement('td');
    countCell.className = 'stats-count';
    countCell.textContent = entry.count;

    tr.append(codeCell, countCell);
    fragment.appendChild(tr);
  });

  if (statsBody) {
    statsBody.replaceChildren(fragment);
  }
  if (statsSummary) {
    statsSummary.textContent = rows.length + ' 种颜色 · ' + data.length + ' 格';
  }
  if (statsPanel) {
    statsPanel.classList.remove('hidden');
  }

  const uniqueColors = new Set(data.map((cell) => cell.hex)).size;
  if (resultMeta) {
    resultMeta.textContent = size + ' × ' + size + ' · ' + uniqueColors + ' 种颜色';
  }
}

function updateLabelSize(data, size, gridContainer) {
  if (!data.length || !gridContainer) return;
  const n = size;
  const usableWidth = Math.max(1, gridContainer.clientWidth - (n - 1));
  const cellWidth = usableWidth / n;
  const longestCode = data.reduce((longest, item) => 
    item.code.length > longest.length ? item.code : longest, ''
  );
  const fontSize = Math.max(1.5, Math.min(12, fitLabelFontSize(longestCode, cellWidth, 12)));
  gridContainer.style.setProperty('--label-size', fontSize.toFixed(2) + 'px');
}

// 复制原 fitLabelFontSize
function fitLabelFontSize(sample, maxWidth, maxSize) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  let size = Math.max(maxSize || 12, 1.5);
  let font = '600 ' + size + 'px ui-monospace, Consolas, monospace';
  ctx.font = font;
  while (size > 1.5 && ctx.measureText(sample).width > maxWidth) {
    size -= 0.25;
    ctx.font = '600 ' + size + 'px ui-monospace, Consolas, monospace';
  }
  return size;
}

// 暴露更新统计的函数供外部调用（比如笔刷修改后）
export function updateStatsOnly(data, size) {
  updateResultStats(data, size);
}