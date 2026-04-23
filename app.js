const canvas = document.getElementById('spriteCanvas');
const ctx = canvas.getContext('2d');
const paletteGrid = document.getElementById('paletteGrid');
const paletteTitle = document.getElementById('paletteTitle');
const gridSizeSelect = document.getElementById('gridSize');
const clearGridBtn = document.getElementById('clearGrid');
const exportBtn = document.getElementById('exportBtn');
const exportFormat = document.getElementById('exportFormat');
const consoleButtons = document.querySelectorAll('.palette-btn');
const currentSwatch = document.getElementById('currentSwatch');
const frameStrip = document.getElementById('frameStrip');
const frameStatus = document.getElementById('frameStatus');
const loopToggle = document.getElementById('loopToggle');
const speedSelect = document.getElementById('speedSelect');
const saveFrameBtn = document.getElementById('saveFrame');
const loadFrameBtn = document.getElementById('loadFrame');
const playSlideshowBtn = document.getElementById('playSlideshow');
const saveProjectBtn = document.getElementById('saveProject');
const loadProjectBtn = document.getElementById('loadProject');
const loadProjectInput = document.getElementById('loadProjectInput');
const eraserBtn = document.getElementById('eraser');
const undoBtn = document.getElementById('undoBtn');
const penSizeButtons = document.querySelectorAll('.pen-size-btn');
const gradientControls = document.getElementById('gradientControls');
const gradientStartInput = document.getElementById('gradientStart');
const gradientEndInput = document.getElementById('gradientEnd');
const gradientStepsInput = document.getElementById('gradientSteps');
const gradientStepsValue = document.getElementById('gradientStepsValue');

const palettes = {
  standard: [
    '#000000', '#d50000', '#ff6d00', '#ffc400', '#00bfa5', '#00b0ff', '#3d5afe', '#651fff',
    '#c51162', '#304ffe', '#00c853', '#ffea00', '#ffffff', '#8e24aa', '#4caf50', '#9e9e9e',
  ],
  gb: ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'],
  nes: ['#7c7c7c', '#0000fc', '#0000bc', '#4428fc', '#940084', '#a80020', '#a81000', '#881400', '#503000', '#007800', '#006800', '#005800', '#004058', '#000000', '#c8c8c8', '#f8f8f8'],
  snes: ['#2e2e2e', '#6b8a2f', '#75336d', '#b55a31', '#d8ffae', '#ff9a00', '#ff0000', '#d0f0ff', '#1e90ff', '#00ffcc', '#00bfa5', '#9acd32', '#f0e68c', '#ffe4c4', '#ffffff', '#000000'],
  tg16: ['#000000', '#003b5d', '#005e64', '#008e6b', '#00b96a', '#00f2ad', '#00ffe5', '#baffc9', '#ffe8c5', '#ffab7a', '#ff6f59', '#ff3b30', '#c90f0f', '#96003c', '#5a2a83', '#1f1469'],
  gradient: [],
};

const paletteState = Object.fromEntries(Object.keys(palettes).map((name) => [name, 0]));
let activePalette = 'standard';
let currentColor = palettes.standard[0];
let isErasing = false;
let gridColumns = 16;
let gridRows = 16;
let gridData = [];
let cellWidth = canvas.width / gridColumns;
let cellHeight = canvas.height / gridRows;
let isDrawing = false;
let penSize = 1;
let activeFrame = 0;
let playbackOn = false;
let playbackStart = 0;
let playbackIndex = 0;
let playbackFrameId = null;

const frameCount = 12;
const speedDurations = { slow: 600, med: 350, fast: 180 };
const frames = Array.from({ length: frameCount }, () => null);
const undoStack = [];
const maxUndoSteps = 32;
const penBrushes = {
  1: [[0, 0]],
  4: [[0, 0], [0, 1], [1, 0], [1, 1]],
  9: [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 0], [0, 1], [1, -1], [1, 0], [1, 1]],
};
const gradientSettings = { start: '#ff7f50', end: '#00c6ff', steps: 8 };

const cloneGrid = (source) => source.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
const emptyGrid = () => Array.from({ length: gridRows }, () => Array(gridColumns).fill(null));

const updateSizes = () => {
  cellWidth = canvas.width / gridColumns;
  cellHeight = canvas.height / gridRows;
};

const initGrid = () => {
  gridData = emptyGrid();
  drawGrid();
};

const saveState = () => {
  undoStack.push(cloneGrid(gridData));
  while (undoStack.length > maxUndoSteps) undoStack.shift();
  undoBtn.disabled = undoStack.length === 0;
};

const restoreState = () => {
  const prev = undoStack.pop();
  if (!prev) return;
  gridData = prev;
  undoBtn.disabled = undoStack.length === 0;
  drawGrid();
  commitFrame();
  renderFrames();
};

const commitFrame = () => {
  frames[activeFrame] = {
    grid: cloneGrid(gridData),
    palette: activePalette,
    currentColor,
    penSize,
    gridColumns,
    gridRows,
  };
};

const frameHasContent = (frame) => frame && frame.grid && frame.grid.some((row) => row.some(Boolean));
const saveCurrentToFrame = () => { commitFrame(); renderFrames(); updateFrameStatus(); };
const loadSelectedFrame = () => { if (frames[activeFrame]) applyFrame(activeFrame); };

const updateCurrentSwatch = () => {
  if (isErasing) {
    currentSwatch.style.background = 'repeating-linear-gradient(135deg, #fff 0, #fff 4px, transparent 4px, transparent 8px)';
    currentSwatch.style.backgroundSize = '14px 14px';
    currentSwatch.setAttribute('aria-label', 'Eraser');
  } else {
    currentSwatch.style.background = currentColor;
    currentSwatch.style.backgroundSize = 'cover';
    currentSwatch.setAttribute('aria-label', currentColor);
  }
};

const drawGrid = () => {
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let row = 0; row < gridRows; row += 1) {
    for (let col = 0; col < gridColumns; col += 1) {
      const color = gridData[row][col];
      if (color) {
        ctx.fillStyle = color;
        ctx.fillRect(col * cellWidth, row * cellHeight, cellWidth, cellHeight);
      }
    }
  }
  ctx.save();
  ctx.strokeStyle = 'rgba(16, 23, 36, 0.65)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  for (let x = 0; x <= gridColumns; x += 1) {
    ctx.beginPath();
    ctx.moveTo(x * cellWidth, 0);
    ctx.lineTo(x * cellWidth, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y <= gridRows; y += 1) {
    ctx.beginPath();
    ctx.moveTo(0, y * cellHeight);
    ctx.lineTo(canvas.width, y * cellHeight);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(17, 25, 38, 0.55)';
  const dotRadius = Math.max(1, Math.min(cellWidth, cellHeight) / 14);
  for (let row = 0; row <= gridRows; row += 1) {
    for (let col = 0; col <= gridColumns; col += 1) {
      ctx.beginPath();
      ctx.arc(col * cellWidth, row * cellHeight, dotRadius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
};

const hexToRgb = (value) => {
  if (typeof value !== 'string') return null;
  let hex = value.replace('#', '').trim();
  if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
  if (hex.length !== 6) return null;
  const parsed = parseInt(hex, 16);
  if (Number.isNaN(parsed)) return null;
  return { r: (parsed >> 16) & 255, g: (parsed >> 8) & 255, b: parsed & 255 };
};
const rgbToHex = (r, g, b) => `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
const generateGradientColors = (start, end, steps) => {
  const startRgb = hexToRgb(start);
  const endRgb = hexToRgb(end);
  if (!startRgb || !endRgb) return palettes.standard.slice(0, Math.max(steps, 1));
  const safeSteps = Math.max(2, Math.min(12, Math.floor(steps) || 8));
  const colors = [];
  for (let i = 0; i < safeSteps; i += 1) {
    const t = safeSteps === 1 ? 0 : i / (safeSteps - 1);
    colors.push(rgbToHex(
      Math.round(startRgb.r + (endRgb.r - startRgb.r) * t),
      Math.round(startRgb.g + (endRgb.g - startRgb.g) * t),
      Math.round(startRgb.b + (endRgb.b - startRgb.b) * t),
    ));
  }
  return colors;
};
const getPaletteColors = (name = activePalette) => (name === 'gradient' ? generateGradientColors(gradientSettings.start, gradientSettings.end, gradientSettings.steps) : (palettes[name] ?? []));
const paletteTitleFor = (name) => {
  if (name === 'gradient') return 'Gradient palette';
  return name === 'standard' ? 'Standard palette' : `${name.toUpperCase()} palette`;
};
const updateGradientDisplay = () => {
  if (!gradientControls) return;
  const active = activePalette === 'gradient';
  gradientControls.hidden = !active;
  gradientStepsValue.textContent = String(gradientSettings.steps);
  if (active) renderPalette();
};
const setPenSize = (size) => {
  penSize = size;
  penSizeButtons.forEach((button) => button.classList.toggle('is-active', Number(button.dataset.size) === size));
};
const setActivePalette = (name, options = {}) => {
  activePalette = name;
  paletteTitle.textContent = paletteTitleFor(name);
  const paletteColors = getPaletteColors(name);
  const storedIndex = Math.min(paletteState[name] ?? 0, Math.max(paletteColors.length - 1, 0));
  paletteState[name] = storedIndex;
  if (!options.preserveColor) currentColor = paletteColors[storedIndex] || currentColor;
  isErasing = false;
  eraserBtn.classList.remove('active');
  updateCurrentSwatch();
  consoleButtons.forEach((button) => button.classList.toggle('active', button.dataset.palette === name));
  updateGradientDisplay();
  renderPalette();
};

const renderPalette = () => {
  paletteGrid.innerHTML = '';
  const colors = getPaletteColors(activePalette);
  colors.forEach((color, index) => {
    const button = document.createElement('button');
    button.className = 'palette-swatch';
    button.style.background = color;
    button.setAttribute('aria-label', color);
    button.addEventListener('click', () => {
      isErasing = false;
      currentColor = color;
      paletteState[activePalette] = index;
      updateCurrentSwatch();
      renderPalette();
      eraserBtn.classList.remove('active');
    });
    if (!isErasing && paletteState[activePalette] === index) button.classList.add('is-selected');
    paletteGrid.append(button);
  });
};

const updateFrameStatus = () => {
  const filled = frames.filter(frameHasContent).length;
  frameStatus.textContent = `Frame ${activeFrame + 1} of 12 • ${filled} populated`;
};

const makeThumb = (frame, index) => {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = `frame-card${index === activeFrame ? ' active' : ''}${frameHasContent(frame) ? ' has-content' : ''}`;
  const thumb = document.createElement('canvas');
  thumb.width = 96;
  thumb.height = 96;
  const t = thumb.getContext('2d');
  t.fillStyle = '#fff';
  t.fillRect(0, 0, thumb.width, thumb.height);
  if (frame && frame.grid) {
    const cw = thumb.width / gridColumns;
    const ch = thumb.height / gridRows;
    for (let r = 0; r < gridRows; r += 1) {
      for (let c = 0; c < gridColumns; c += 1) {
        const cell = frame.grid[r]?.[c];
        if (cell) {
          t.fillStyle = cell;
          t.fillRect(c * cw, r * ch, cw, ch);
        }
      }
    }
  }
  card.append(thumb);
  const label = document.createElement('div');
  label.className = 'frame-label';
  label.textContent = `Frame ${index + 1}`;
  card.append(label);
  card.addEventListener('click', () => {
    commitFrame();
    applyFrame(index);
  });
  return card;
};

const renderFrames = () => {
  frameStrip.innerHTML = '';
  frames.forEach((frame, index) => frameStrip.appendChild(makeThumb(frame, index)));
};

const applyFrame = (index) => {
  const frame = frames[index];
  if (!frame) {
    frames[index] = { grid: emptyGrid(), palette: activePalette, currentColor, penSize, gridColumns, gridRows };
  }
  const safe = frames[index];
  activeFrame = index;
  if (safe.gridColumns && safe.gridRows && (safe.gridColumns !== gridColumns || safe.gridRows !== gridRows)) {
    gridColumns = safe.gridColumns;
    gridRows = safe.gridRows;
    gridSizeSelect.value = `${gridColumns}x${gridRows}`;
    updateSizes();
  }
  gridData = cloneGrid(safe.grid || emptyGrid());
  activePalette = safe.palette || 'standard';
  currentColor = safe.currentColor || getPaletteColors(activePalette)[0] || '#000000';
  penSize = safe.penSize || 1;
  penSizeButtons.forEach((button) => button.classList.toggle('is-active', Number(button.dataset.size) === penSize));
  setActivePalette(activePalette, { preserveColor: true });
  drawGrid();
  updateFrameStatus();
  renderFrames();
};

const commitAndRender = () => {
  commitFrame();
  renderFrames();
  updateFrameStatus();
};

const paintAt = (col, row) => {
  const brush = penBrushes[penSize] || penBrushes[1];
  brush.forEach(([dx, dy]) => {
    const x = col + dx;
    const y = row + dy;
    if (x >= 0 && x < gridColumns && y >= 0 && y < gridRows) {
      gridData[y][x] = isErasing ? null : currentColor;
    }
  });
  drawGrid();
};

const grabCell = (event) => {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const x = (event.clientX - rect.left) * scaleX;
  const y = (event.clientY - rect.top) * scaleY;
  const col = Math.floor(x / cellWidth);
  const row = Math.floor(y / cellHeight);
  if (col < 0 || col >= gridColumns || row < 0 || row >= gridRows) return null;
  return { row, col };
};

canvas.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  isDrawing = true;
  canvas.setPointerCapture?.(event.pointerId);
  saveState();
  const cell = grabCell(event);
  if (cell) paintAt(cell.col, cell.row);
});
canvas.addEventListener('pointermove', (event) => {
  if (!isDrawing) return;
  const cell = grabCell(event);
  if (cell) paintAt(cell.col, cell.row);
});
const stopDrawing = (event) => {
  if (!isDrawing) return;
  isDrawing = false;
  canvas.releasePointerCapture?.(event.pointerId);
  commitAndRender();
};
canvas.addEventListener('pointerup', stopDrawing);
canvas.addEventListener('pointercancel', stopDrawing);
canvas.addEventListener('pointerleave', stopDrawing);

clearGridBtn.addEventListener('click', () => {
  saveState();
  initGrid();
  commitAndRender();
});
undoBtn.addEventListener('click', restoreState);

gridSizeSelect.addEventListener('change', (event) => {
  saveState();
  const [cols, rows] = event.target.value.split('x').map(Number);
  gridColumns = cols;
  gridRows = rows;
  updateSizes();
  initGrid();
  commitAndRender();
});

eraserBtn.addEventListener('click', () => {
  isErasing = true;
  currentColor = null;
  updateCurrentSwatch();
  eraserBtn.classList.add('active');
  renderPalette();
});

const buildExportCanvas = () => {
  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = canvas.width;
  exportCanvas.height = canvas.height;
  const exportCtx = exportCanvas.getContext('2d');
  exportCtx.fillStyle = '#ffffff';
  exportCtx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
  for (let row = 0; row < gridRows; row += 1) {
    for (let col = 0; col < gridColumns; col += 1) {
      const color = gridData[row][col];
      if (color) {
        exportCtx.fillStyle = color;
        exportCtx.fillRect(col * cellWidth, row * cellHeight, cellWidth, cellHeight);
      }
    }
  }
  return exportCanvas;
};

const downloadFile = (content, filename, mimeType = 'application/json') => {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
};

const handleBmpDownload = (exportCanvas, filename) => {
  const width = exportCanvas.width;
  const height = exportCanvas.height;
  const ctx2 = exportCanvas.getContext('2d');
  const imageData = ctx2.getImageData(0, 0, width, height);
  const data = imageData.data;
  const rowPad = (4 - (width * 3) % 4) % 4;
  const imageSize = (width * 3 + rowPad) * height;
  const fileSize = 54 + imageSize;
  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);
  view.setUint16(0, 0x4d42, true);
  view.setUint32(2, fileSize, true);
  view.setUint32(10, 54, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, imageSize, true);
  let offset = 54;
  for (let y = height - 1; y >= 0; y -= 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      view.setUint8(offset++, data[i + 2]);
      view.setUint8(offset++, data[i + 1]);
      view.setUint8(offset++, data[i]);
    }
    for (let p = 0; p < rowPad; p += 1) view.setUint8(offset++, 0);
  }
  downloadFile(new Blob([buffer], { type: 'image/bmp' }), filename);
};

exportBtn.addEventListener('click', () => {
  const format = exportFormat.value;
  const exportCanvas = buildExportCanvas();
  if (format === 'bmp') {
    handleBmpDownload(exportCanvas, `flipsprites-${gridColumns}x${gridRows}.bmp`);
    return;
  }
  const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
  exportCanvas.toBlob((blob) => {
    if (blob) downloadFile(blob, `flipsprites-${gridColumns}x${gridRows}.${format}`, mime);
  }, mime, format === 'jpeg' ? 0.9 : 1);
});

const buildProjectPayload = () => ({
  version: 'flipsprites-1',
  gridColumns,
  gridRows,
  frames,
  activeFrame,
  activePalette,
  currentColor,
  penSize,
  gradientSettings,
  loop: loopToggle.checked,
  speed: speedSelect.value,
});

const saveProject = () => {
  commitFrame();
  downloadFile(JSON.stringify(buildProjectPayload(), null, 2), 'flipsprites-project.json');
};

const loadProject = async (file) => {
  try {
    const data = JSON.parse(await file.text());
    if (data.gridColumns && data.gridRows) {
      gridColumns = data.gridColumns;
      gridRows = data.gridRows;
      gridSizeSelect.value = `${gridColumns}x${gridRows}`;
      updateSizes();
    }
    if (Array.isArray(data.frames)) {
      for (let i = 0; i < frameCount; i += 1) {
        const incoming = data.frames[i];
        frames[i] = incoming && incoming.grid ? incoming : null;
      }
    }
    activeFrame = Math.min(Math.max(data.activeFrame || 0, 0), frameCount - 1);
    activePalette = data.activePalette || 'standard';
    currentColor = data.currentColor || currentColor;
    penSize = data.penSize || 1;
    loopToggle.checked = data.loop !== false;
    speedSelect.value = data.speed || 'med';
    if (data.gradientSettings) Object.assign(gradientSettings, data.gradientSettings);
    if (!frames[activeFrame]) frames[activeFrame] = createFrame();
    applyFrame(activeFrame);
    renderFrames();
  } catch {
    alert('Could not load project file.');
  }
};

saveFrameBtn.addEventListener('click', saveCurrentToFrame);
loadFrameBtn.addEventListener('click', loadSelectedFrame);
playSlideshowBtn.addEventListener('click', () => { playbackOn = !playbackOn; playbackStart = 0; });
saveProjectBtn.addEventListener('click', saveProject);
loadProjectBtn.addEventListener('click', () => loadProjectInput.click());
loadProjectInput.addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  if (file) await loadProject(file);
  event.target.value = '';
});

const handleGradientInput = () => {
  gradientSettings.start = gradientStartInput.value;
  gradientSettings.end = gradientEndInput.value;
  gradientSettings.steps = Number(gradientStepsInput.value) || gradientSettings.steps;
  updateGradientDisplay();
};

gradientStartInput.addEventListener('input', handleGradientInput);
gradientEndInput.addEventListener('input', handleGradientInput);
gradientStepsInput.addEventListener('input', handleGradientInput);

penSizeButtons.forEach((button) => {
  button.addEventListener('click', () => setPenSize(Number(button.dataset.size)));
});
consoleButtons.forEach((button) => {
  button.addEventListener('click', () => setActivePalette(button.dataset.palette));
});

const nextPlayableFrame = (startIndex, direction) => {
  let idx = startIndex;
  for (let i = 0; i < frameCount; i += 1) {
    idx = (idx + direction + frameCount) % frameCount;
    if (frameHasContent(frames[idx])) return idx;
  }
  return startIndex;
};

const animatePlayback = (time) => {
  if (playbackOn) {
    const duration = speedDurations[speedSelect.value] || speedDurations.med;
    if (!playbackStart) playbackStart = time;
    if (time - playbackStart >= duration) {
      playbackStart = time;
      const filled = frames.map((frame, index) => ({ frame, index })).filter(({ frame }) => frameHasContent(frame));
      if (!filled.length) {
        playbackOn = false;
      } else {
        const current = filled.findIndex(({ index }) => index === activeFrame);
        const nextIdx = current < 0 ? filled[0].index : filled[(current + 1) % filled.length].index;
        if (current >= 0 && current === filled.length - 1 && !loopToggle.checked) {
          playbackOn = false;
        } else {
          applyFrame(nextIdx);
        }
      }
    }
  }
  if (playbackOn && frameHasContent(frames[activeFrame])) {
    // render only content frames in the canvas area; no-op here, applyFrame handles it
  }
  playbackFrameId = requestAnimationFrame(animatePlayback);
};

canvas.addEventListener('dblclick', () => {
  playbackOn = !playbackOn;
  playbackStart = 0;
});

canvas.addEventListener('click', (event) => {
  if (!isDrawing && !playbackOn) {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    const cell = { row: Math.floor(y / cellHeight), col: Math.floor(x / cellWidth) };
    saveState();
    paintAt(cell.col, cell.row);
    commitAndRender();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.code === 'Space' || event.code === 'Enter') {
    event.preventDefault();
    playbackOn = !playbackOn;
    playbackStart = 0;
  }
});

updateGradientDisplay();
setPenSize(1);
updateSizes();
setActivePalette('standard');
initGrid();
for (let i = 0; i < frameCount; i += 1) {
  frames[i] = null;
}
commitFrame();
renderFrames();
updateFrameStatus();
playbackFrameId = requestAnimationFrame(animatePlayback);
