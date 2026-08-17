import './style.css';
import { PALETTE } from './palette.js';
import { hexToRgb, textColorFor } from './color-utils.js';
import { processGrid } from './grid-processor.js';
import { 
  setUIReferences, 
  setColorMap, 
  setGridSize, 
  renderGrid, 
  updateStatsOnly 
} from './ui-controller.js';

// DOM 引用
const fileInput = document.getElementById('fileInput');
const dropZone = document.getElementById('dropZone');
const previewFrame = document.getElementById('previewFrame');
const previewImg = document.getElementById('previewImg');
const errorMsg = document.getElementById('errorMsg');
const densitySlider = document.getElementById('densitySlider');
const densityValue = document.getElementById('densityValue');
const exportBtn = document.getElementById('exportBtn');
const gridPlaceholder = document.getElementById('gridPlaceholder');
const resultGrid = document.getElementById('resultGrid');
const resultMeta = document.getElementById('resultMeta');
const statsPanel = document.getElementById('statsPanel');
const statsSummary = document.getElementById('statsSummary');
const statsBody = document.getElementById('statsBody');
const brushBar = document.getElementById('brushBar');
const brushSwatch = document.getElementById('brushSwatch');
const brushCode = document.getElementById('brushCode');
const brushChangeBtn = document.getElementById('brushChangeBtn');
const brushExitBtn = document.getElementById('brushExitBtn');
const replaceModal = document.getElementById('replaceModal');
const modalCurrent = document.getElementById('modalCurrent');
const modalSearch = document.getElementById('modalSearch');
const paletteGrid = document.getElementById('paletteGrid');
const selectedSwatch = document.getElementById('selectedSwatch');
const selectedLabel = document.getElementById('selectedLabel');
const modalApplyBtn = document.getElementById('modalApplyBtn');
const modalCancelBtn = document.getElementById('modalCancelBtn');
const modalCloseBtn = document.getElementById('modalCloseBtn');
const methodButtons = Array.from(document.querySelectorAll('.method-btn'));

// 初始化 UI 控制器
setUIReferences({ resultGrid });
const colorHexByCode = new Map(PALETTE.map(item => [item.code, item.hex]));
setColorMap(colorHexByCode);

// 状态变量
let sourceImage = null;
let previewUrl = null;
let gridData = [];
let gridSize = 24;
let processTimer = null;
let errorTimer = null;
let resizeObserver = null;
let selectedCellIndex = -1;
let modalMethod = 'all';
let modalColorCode = '';
let brushColorCode = null;
let brushActive = false;
let isPointerDown = false;
let statsTimer = null;

// 辅助函数（保持不变）
function showError(message) {
  errorMsg.textContent = message;
  errorMsg.hidden = false;
  clearTimeout(errorTimer);
  errorTimer = setTimeout(() => {
    errorMsg.hidden = true;
  }, 4000);
}

function handleFile(file) {
  if (!file) return;
  if (!['image/jpeg', 'image/png'].includes(file.type)) {
    showError('仅支持 JPG 或 PNG 图片');
    return;
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = url;
    sourceImage = img;
    previewImg.src = url;
    previewFrame.classList.remove('hidden');
    closeReplaceModal();
    exitBrush();
    processGridWithCurrentSettings();
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    showError('图片加载失败，请更换文件后重试');
  };
  img.src = url;
}

async function processGridWithCurrentSettings() {
  if (!sourceImage) return;
  resultMeta.textContent = '处理中…';
  try {
    const data = await processGrid(sourceImage, gridSize);
    gridData = data;
    renderGrid(gridData, gridSize);
    // 更新 UI 中的 gridSize
    setGridSize(gridSize);
    // 注册 resize 观察
    if (!resizeObserver) {
      resizeObserver = new ResizeObserver(() => {
        // 当容器大小变化时更新标签大小，但 renderGrid 内部已处理
        // 这里可以调用更新标签的函数，但我们已在 renderGrid 中调用
      });
    }
    // 由于 renderGrid 内部调用了 updateLabelSize，这里无需额外操作
  } catch (err) {
    showError('处理图片时出错：' + err.message);
  }
}

// 渲染色板（模态框）
function renderPaletteSwatches(query) {
  const normalized = query.trim().toLowerCase();
  const fragment = document.createDocumentFragment();
  PALETTE.forEach((item) => {
    if (normalized && 
        !item.code.toLowerCase().includes(normalized) && 
        !item.hex.toLowerCase().includes(normalized)) {
      return;
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'swatch' + (item.code === modalColorCode ? ' selected' : '');
    button.style.backgroundColor = item.hex;
    button.style.color = textColorFor(item.hex);
    button.textContent = item.code;
    button.title = item.code + ' ' + item.hex;
    button.addEventListener('click', () => {
      modalColorCode = item.code;
      renderPaletteSwatches(modalSearch.value);
    });
    fragment.appendChild(button);
  });
  paletteGrid.replaceChildren(fragment);
  updateSelectedLabel();
}

function updateSelectedLabel() {
  const hex = colorHexByCode.get(modalColorCode) || '#ffffff';
  selectedSwatch.style.backgroundColor = hex;
  selectedLabel.textContent = modalColorCode ? modalColorCode + ' · ' + hex : '未选择颜色';
}

function setMethodButtons() {
  methodButtons.forEach((button) => {
    button.classList.toggle('active', button.dataset.method === modalMethod);
  });
  modalApplyBtn.textContent = modalMethod === 'brush' ? '进入笔刷' : '应用替换';
}

function closeReplaceModal() {
  replaceModal.classList.add('hidden');
  selectedCellIndex = -1;
}

function openReplaceModal(index) {
  if (!gridData[index]) return;
  selectedCellIndex = index;
  modalColorCode = gridData[index].code;
  modalMethod = 'all';
  modalCurrent.textContent = '当前像素 ' + (index + 1) + ' · ' + gridData[index].code;
  modalSearch.value = '';
  setMethodButtons();
  renderPaletteSwatches('');
  replaceModal.classList.remove('hidden');
  modalSearch.focus();
}

function openBrushPicker() {
  selectedCellIndex = -1;
  modalColorCode = brushColorCode;
  modalMethod = 'brush';
  modalCurrent.textContent = '笔刷颜色 · ' + brushColorCode;
  modalSearch.value = '';
  setMethodButtons();
  renderPaletteSwatches('');
  replaceModal.classList.remove('hidden');
  modalSearch.focus();
}

function enterBrush(code) {
  brushColorCode = code;
  brushActive = true;
  brushSwatch.style.backgroundColor = colorHexByCode.get(code);
  brushCode.textContent = code;
  brushBar.classList.remove('hidden');
  resultGrid.classList.add('brush-active');
}

function exitBrush() {
  brushActive = false;
  isPointerDown = false;
  brushBar.classList.add('hidden');
  resultGrid.classList.remove('brush-active');
}

function paintCell(index, code) {
  if (!gridData[index] || gridData[index].code === code) return;
  const hex = colorHexByCode.get(code);
  gridData[index] = { ...gridData[index], code, hex };
  const cell = resultGrid.children[index];
  if (cell) {
    cell.style.backgroundColor = hex;
    cell.style.color = textColorFor(hex);
    cell.textContent = code;
  }
  // 更新统计
  updateStatsOnly(gridData, gridSize);
}

function replaceAllWith(index, code) {
  if (!gridData[index]) return;
  const sourceHex = gridData[index].hex;
  const targetHex = colorHexByCode.get(code);
  if (sourceHex === targetHex) return;
  for (let i = 0; i < gridData.length; i++) {
    if (gridData[i].hex === sourceHex) {
      gridData[i] = { ...gridData[i], code, hex: targetHex };
    }
  }
  renderGrid(gridData, gridSize);
}

// 导出 PNG（直接从原代码移植，因为不依赖其他模块）
function exportPNG() {
  if (!gridData.length) return;
  const n = gridSize;
  const cellSize = Math.max(24, Math.min(64, Math.floor(4096 / n)));
  const canvas = document.createElement('canvas');
  canvas.width = n * cellSize;
  canvas.height = n * cellSize;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < gridData.length; i++) {
    const row = Math.floor(i / n);
    const col = i % n;
    ctx.fillStyle = gridData[i].hex;
    ctx.fillRect(col * cellSize, row * cellSize, cellSize, cellSize);
  }
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= n; i++) {
    const pos = i * cellSize + 0.5;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, canvas.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(canvas.width, pos);
    ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const longestCode = gridData.reduce((longest, item) => 
    item.code.length > longest.length ? item.code : longest, ''
  );
  // 复用 fitLabelFontSize 逻辑（简单实现）
  const fit = (sample, maxWidth, maxSize) => {
    const c = document.createElement('canvas');
    const t = c.getContext('2d');
    let size = Math.max(maxSize || 12, 1.5);
    let font = '600 ' + size + 'px ui-monospace, Consolas, monospace';
    t.font = font;
    while (size > 1.5 && t.measureText(sample).width > maxWidth) {
      size -= 0.25;
      t.font = '600 ' + size + 'px ui-monospace, Consolas, monospace';
    }
    return size;
  };
  const fontSize = Math.max(6, fit(longestCode, cellSize * 0.9, 20));
  ctx.font = '600 ' + fontSize + 'px ui-monospace, Consolas, monospace';
  for (let i = 0; i < gridData.length; i++) {
    const row = Math.floor(i / n);
    const col = i % n;
    ctx.fillStyle = textColorFor(gridData[i].hex);
    ctx.fillText(gridData[i].code, (col + 0.5) * cellSize, (row + 0.5) * cellSize);
  }
  canvas.toBlob((blob) => {
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = 'perler-' + n + 'x' + n + '-' + Date.now() + '.png';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}

// 绑定事件
fileInput.addEventListener('change', () => {
  handleFile(fileInput.files[0]);
  fileInput.value = '';
});

dropZone.addEventListener('click', () => fileInput.click());
dropZone.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    fileInput.click();
  }
});

['dragenter', 'dragover'].forEach((type) => {
  dropZone.addEventListener(type, (event) => {
    event.preventDefault();
    dropZone.classList.add('drag-over');
  });
});

['dragleave', 'drop'].forEach((type) => {
  dropZone.addEventListener(type, (event) => {
    event.preventDefault();
    dropZone.classList.remove('drag-over');
  });
});

dropZone.addEventListener('drop', (event) => {
  const file = event.dataTransfer.files[0];
  if (file) handleFile(file);
});

window.addEventListener('dragover', (event) => event.preventDefault());
window.addEventListener('drop', (event) => event.preventDefault());

densitySlider.addEventListener('input', () => {
  gridSize = Number(densitySlider.value);
  densityValue.textContent = gridSize + ' × ' + gridSize;
  clearTimeout(processTimer);
  processTimer = setTimeout(() => {
    if (sourceImage) {
      processGridWithCurrentSettings();
    }
  }, 120);
});

resultGrid.addEventListener('click', (event) => {
  if (brushActive) return;
  const cell = event.target.closest('.grid-cell');
  if (!cell) return;
  const index = Array.prototype.indexOf.call(resultGrid.children, cell);
  if (index >= 0) openReplaceModal(index);
});

resultGrid.addEventListener('pointerdown', (event) => {
  if (!brushActive) return;
  const cell = event.target.closest('.grid-cell');
  if (!cell) return;
  event.preventDefault();
  isPointerDown = true;
  const index = Array.prototype.indexOf.call(resultGrid.children, cell);
  paintCell(index, brushColorCode);
});

resultGrid.addEventListener('pointerover', (event) => {
  if (!brushActive || !isPointerDown) return;
  const cell = event.target.closest('.grid-cell');
  if (!cell) return;
  const index = Array.prototype.indexOf.call(resultGrid.children, cell);
  paintCell(index, brushColorCode);
});

window.addEventListener('pointerup', () => {
  if (isPointerDown) {
    isPointerDown = false;
    updateStatsOnly(gridData, gridSize);
  }
});

modalSearch.addEventListener('input', () => {
  renderPaletteSwatches(modalSearch.value);
});

methodButtons.forEach((button) => {
  button.addEventListener('click', () => {
    modalMethod = button.dataset.method;
    setMethodButtons();
  });
});

modalApplyBtn.addEventListener('click', () => {
  const code = modalColorCode;
  if (modalMethod === 'brush') {
    enterBrush(code);
    closeReplaceModal();
    return;
  }
  if (selectedCellIndex < 0) return;
  if (modalMethod === 'all') {
    replaceAllWith(selectedCellIndex, code);
  } else if (modalMethod === 'current') {
    paintCell(selectedCellIndex, code);
    updateStatsOnly(gridData, gridSize);
  }
  closeReplaceModal();
});

modalCancelBtn.addEventListener('click', closeReplaceModal);
modalCloseBtn.addEventListener('click', closeReplaceModal);
replaceModal.addEventListener('click', (event) => {
  if (event.target === replaceModal) closeReplaceModal();
});

brushChangeBtn.addEventListener('click', openBrushPicker);
brushExitBtn.addEventListener('click', exitBrush);

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (!replaceModal.classList.contains('hidden')) {
    closeReplaceModal();
  } else if (brushActive) {
    exitBrush();
  }
});

exportBtn.addEventListener('click', exportPNG);

// 初始化时，禁用导出按钮，显示占位
exportBtn.disabled = true;