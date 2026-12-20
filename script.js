const canvas = document.getElementById('main-canvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });

const previewCanvas = document.getElementById('preview-canvas');
const previewCtx = previewCanvas.getContext('2d');

let width = window.innerWidth;
let height = window.innerHeight;

canvas.width = previewCanvas.width = width;
canvas.height = previewCanvas.height = height;

ctx.lineCap = ctx.lineJoin = 'round';
previewCtx.lineCap = previewCtx.lineJoin = 'round';

const APP_STATE = {
  mode: 'IDLE',
  brushSize: 6,
  colorIndex: 0,
  colors: ['#00ff88', '#ff5555', '#44aaff', '#ffe600', '#ffffff', '#111111'],
  shapeIndex: 0,
  shapes: ['Circle', 'Rectangle', 'Triangle', 'Line'],
  currentPath: [],
  lastPosition: null,
  landmarks: null,
  background: 'blackboard',
  fistStart: null,
  isVoiceOn: false,
  recognition: null,
  history: [],
  redoStack: [],
  maxHistory: 30,
  strokeActive: false
};

function pushHistory() {
  try {
    APP_STATE.history.push(ctx.getImageData(0, 0, width, height));
    if (APP_STATE.history.length > APP_STATE.maxHistory) APP_STATE.history.shift();
    APP_STATE.redoStack = [];
  } catch (e) {
    console.warn('History skipped:', e);
  }
}

function restoreImage(imageData) {
  ctx.clearRect(0, 0, width, height);
  ctx.putImageData(imageData, 0, 0);
}

function undo() {
  if (APP_STATE.history.length <= 1) return window.UI.say('Nothing to undo.');

  APP_STATE.redoStack.push(APP_STATE.history.pop());
  restoreImage(APP_STATE.history[APP_STATE.history.length - 1]);
  window.UI.say('Undo done.');
}

function redo() {
  if (!APP_STATE.redoStack.length) return window.UI.say('Nothing to redo.');

  const img = APP_STATE.redoStack.pop();
  APP_STATE.history.push(img);
  restoreImage(img);
  window.UI.say('Redo done.');
}

function clearCanvas(save = true) {
  ctx.clearRect(0, 0, width, height);
  previewCtx.clearRect(0, 0, width, height);
  APP_STATE.currentPath = [];
  APP_STATE.lastPosition = null;

  if (save) pushHistory();

  window.UI.say('Board cleared.');
}

function setBackground(type) {
  APP_STATE.background = type;

  document.body.classList.remove('bg-blackboard', 'bg-whiteboard', 'bg-grid', 'bg-notebook');
  document.body.classList.add('bg-' + type);

  window.UI.say('Background changed to ' + type + '.');
}

function drawExportBackground(targetCtx, w, h) {
  if (APP_STATE.background === 'whiteboard') {
    targetCtx.fillStyle = '#f6f6f6';
    targetCtx.fillRect(0, 0, w, h);
  } else if (APP_STATE.background === 'notebook') {
    targetCtx.fillStyle = '#fbfbf0';
    targetCtx.fillRect(0, 0, w, h);
    targetCtx.strokeStyle = 'rgba(60,120,255,.35)';

    for (let y = 0; y < h; y += 32) {
      targetCtx.beginPath();
      targetCtx.moveTo(0, y);
      targetCtx.lineTo(w, y);
      targetCtx.stroke();
    }
  } else {
    targetCtx.fillStyle = '#101010';
    targetCtx.fillRect(0, 0, w, h);

    if (APP_STATE.background === 'grid') {
      targetCtx.strokeStyle = 'rgba(255,255,255,.12)';

      for (let x = 0; x < w; x += 36) {
        targetCtx.beginPath();
        targetCtx.moveTo(x, 0);
        targetCtx.lineTo(x, h);
        targetCtx.stroke();
      }

      for (let y = 0; y < h; y += 36) {
        targetCtx.beginPath();
        targetCtx.moveTo(0, y);
        targetCtx.lineTo(w, y);
        targetCtx.stroke();
      }
    }
  }
}

function getExportImage() {
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;

  const outCtx = out.getContext('2d');
  drawExportBackground(outCtx, width, height);
  outCtx.drawImage(canvas, 0, 0);

  return out.toDataURL('image/png');
}

function savePNG() {
  const link = document.createElement('a');
  link.download = 'air-canvas-drawing.png';
  link.href = getExportImage();
  link.click();

  window.UI.say('PNG saved.');
}

function savePDF() {
  const image = getExportImage();
  const win = window.open('', '_blank');

  if (!win) return window.UI.say('Popup blocked. Allow popups to save PDF.');

  win.document.write(`
    <!doctype html>
    <title>Air Canvas PDF</title>
    <style>
      body{margin:0;display:grid;place-items:center;background:#fff}
      img{max-width:100vw;max-height:100vh}
    </style>
    <img src="${image}" onload="setTimeout(()=>print(),300)">
  `);

  win.document.close();
  window.UI.say('PDF print window opened. Choose Save as PDF.');
}

function finalizeShape() {
  if (APP_STATE.mode !== 'SHAPING' || APP_STATE.currentPath.length < 2) return;

  previewCtx.clearRect(0, 0, width, height);

  const shape = window.ShapeUtils.autoCorrectShape(
    APP_STATE.currentPath,
    APP_STATE.shapes[APP_STATE.shapeIndex]
  );

  window.ShapeUtils.drawAutoCorrectedShape(
    ctx,
    shape,
    APP_STATE.colors[APP_STATE.colorIndex],
    APP_STATE.brushSize,
    false
  );

  APP_STATE.currentPath = [];
  APP_STATE.lastPosition = null;
  pushHistory();

  window.UI.say('Shape placed.');
}

function cycleColor() {
  APP_STATE.colorIndex = (APP_STATE.colorIndex + 1) % APP_STATE.colors.length;
  window.UI.updateColor(APP_STATE.colors[APP_STATE.colorIndex]);
  window.UI.updateMode(APP_STATE.mode, APP_STATE.colors[APP_STATE.colorIndex]);
  window.UI.say('Color changed.');
}

function cycleShape() {
  APP_STATE.shapeIndex = (APP_STATE.shapeIndex + 1) % APP_STATE.shapes.length;
  window.UI.updateShape(APP_STATE.shapes[APP_STATE.shapeIndex]);
  window.UI.say('Shape selected: ' + APP_STATE.shapes[APP_STATE.shapeIndex]);
}

function handleCommand(command) {
  const c = command.toLowerCase();
  window.UI.say('Voice: ' + command);

  if (c.includes('clear')) clearCanvas();
  else if (c.includes('undo')) undo();
  else if (c.includes('redo')) redo();
  else if (c.includes('save') && c.includes('pdf')) savePDF();
  else if (c.includes('save')) savePNG();
  else if (c.includes('color')) cycleColor();
  else if (c.includes('shape')) {
    APP_STATE.mode = 'SHAPING';
    cycleShape();
    window.UI.updateMode(APP_STATE.mode, APP_STATE.colors[APP_STATE.colorIndex]);
  } else if (c.includes('eraser') || c.includes('erase')) {
    APP_STATE.mode = 'ERASING';
    window.UI.updateMode(APP_STATE.mode, APP_STATE.colors[APP_STATE.colorIndex]);
  } else if (c.includes('draw')) {
    APP_STATE.mode = 'DRAWING';
    window.UI.updateMode(APP_STATE.mode, APP_STATE.colors[APP_STATE.colorIndex]);
  } else if (c.includes('presentation') || c.includes('full screen')) {
    togglePresentation();
  } else if (c.includes('grid')) setBackground('grid');
  else if (c.includes('white')) setBackground('whiteboard');
  else if (c.includes('notebook')) setBackground('notebook');
  else if (c.includes('black')) setBackground('blackboard');
  else window.UI.say('Command not recognized.');
}

function toggleVoice() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    return window.UI.say('Voice commands are not supported in this browser.');
  }

  if (!APP_STATE.recognition) {
    APP_STATE.recognition = new SpeechRecognition();
    APP_STATE.recognition.continuous = true;
    APP_STATE.recognition.lang = 'en-US';
    APP_STATE.recognition.interimResults = false;

    APP_STATE.recognition.onresult = event => {
      const text = event.results[event.results.length - 1][0].transcript.trim();
      handleCommand(text);
    };

    APP_STATE.recognition.onerror = e => window.UI.say('Voice error: ' + e.error);

    APP_STATE.recognition.onend = () => {
      if (APP_STATE.isVoiceOn) APP_STATE.recognition.start();
    };
  }

  APP_STATE.isVoiceOn = !APP_STATE.isVoiceOn;
  document.getElementById('btn-voice').innerText = APP_STATE.isVoiceOn ? 'Voice On' : 'Voice Off';

  if (APP_STATE.isVoiceOn) {
    APP_STATE.recognition.start();
    window.UI.say('Voice commands enabled.');
  } else {
    APP_STATE.recognition.stop();
    window.UI.say('Voice commands disabled.');
  }
}

function togglePresentation() {
  document.body.classList.toggle('presentation');
  window.UI.say('Presentation mode changed.');
}

function resizeCanvas() {
  const temp = document.createElement('canvas');
  temp.width = width;
  temp.height = height;
  temp.getContext('2d').drawImage(canvas, 0, 0);

  width = window.innerWidth;
  height = window.innerHeight;

  canvas.width = previewCanvas.width = width;
  canvas.height = previewCanvas.height = height;

  ctx.drawImage(temp, 0, 0);
  ctx.lineCap = ctx.lineJoin = 'round';
  previewCtx.lineCap = previewCtx.lineJoin = 'round';

  pushHistory();
}

function handleTransitions(gesture) {
  if (gesture === 'V_SHAPE' && window.GestureUtils.isDebounced('shape_cycle', 900)) {
    cycleShape();
    APP_STATE.mode = 'SHAPING';
    window.UI.updateMode(APP_STATE.mode, APP_STATE.colors[APP_STATE.colorIndex]);
    APP_STATE.lastPosition = null;
    return;
  }

  if (gesture === 'THREE_FINGERS' && window.GestureUtils.isDebounced('color_cycle', 900)) {
    cycleColor();
  }

  let targetMode = APP_STATE.mode;

  if (gesture === 'FIST') targetMode = 'IDLE';
  if (gesture === 'DRAW' && APP_STATE.mode !== 'SHAPING') targetMode = 'DRAWING';
  if (gesture === 'PALM') targetMode = 'ERASING';
  if (gesture === 'PINCH') targetMode = 'SIZE_ADJUST';

  if (APP_STATE.mode === 'SHAPING' && targetMode !== 'SHAPING') finalizeShape();

  if (targetMode !== APP_STATE.mode) {
    if (APP_STATE.strokeActive && ['DRAWING', 'ERASING'].includes(APP_STATE.mode)) {
      pushHistory();
    }

    APP_STATE.strokeActive = false;
    APP_STATE.lastPosition = null;
    window.GestureUtils.resetSmoothing();

    APP_STATE.mode = targetMode;
    window.UI.updateMode(APP_STATE.mode, APP_STATE.colors[APP_STATE.colorIndex]);
  }
}

function processLogicRender(gesture, tx, ty) {
  const color = APP_STATE.colors[APP_STATE.colorIndex];

  if (APP_STATE.mode === 'DRAWING') {
    ctx.globalCompositeOperation = 'source-over';
    ctx.lineWidth = APP_STATE.brushSize;
    ctx.strokeStyle = color;

    ctx.beginPath();
    ctx.moveTo(APP_STATE.lastPosition?.x ?? tx, APP_STATE.lastPosition?.y ?? ty);
    ctx.lineTo(tx, ty);
    ctx.stroke();

    APP_STATE.strokeActive = true;
  } else if (APP_STATE.mode === 'ERASING') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = APP_STATE.brushSize * 3;

    ctx.beginPath();
    ctx.moveTo(APP_STATE.lastPosition?.x ?? tx, APP_STATE.lastPosition?.y ?? ty);
    ctx.lineTo(tx, ty);
    ctx.stroke();

    ctx.globalCompositeOperation = 'source-over';
    APP_STATE.strokeActive = true;
  } else if (APP_STATE.mode === 'SHAPING' && gesture === 'DRAW') {
    APP_STATE.currentPath.push({ x: tx, y: ty });

    previewCtx.clearRect(0, 0, width, height);

    const shape = window.ShapeUtils.autoCorrectShape(
      APP_STATE.currentPath,
      APP_STATE.shapes[APP_STATE.shapeIndex]
    );

    window.ShapeUtils.drawAutoCorrectedShape(
      previewCtx,
      shape,
      color,
      APP_STATE.brushSize,
      true
    );
  } else if (APP_STATE.mode === 'SIZE_ADJUST' && gesture === 'PINCH' && APP_STATE.landmarks) {
    const rawDist = window.GestureUtils.getDistance(APP_STATE.landmarks[4], APP_STATE.landmarks[8]);
    APP_STATE.brushSize = Math.max(2, Math.min(rawDist * width * 0.5, 55));
    window.UI.updateBrushSizePreview(APP_STATE.brushSize);
  }

  if (
    ['DRAWING', 'ERASING'].includes(APP_STATE.mode) ||
    (APP_STATE.mode === 'SHAPING' && gesture === 'DRAW')
  ) {
    APP_STATE.lastPosition = { x: tx, y: ty };
  } else {
    APP_STATE.lastPosition = null;
  }
}

function handleFistClear(gesture) {
  if (gesture !== 'FIST') {
    APP_STATE.fistStart = null;
    return;
  }

  if (!APP_STATE.fistStart) APP_STATE.fistStart = Date.now();

  if (
    Date.now() - APP_STATE.fistStart > 2000 &&
    window.GestureUtils.isDebounced('fist_clear', 2500)
  ) {
    clearCanvas();
    APP_STATE.fistStart = null;
  }
}

function updateFrame() {
  if (APP_STATE.landmarks) {
    const rawTip = APP_STATE.landmarks[8];
    const targetX = (1 - rawTip.x) * width;
    const targetY = rawTip.y * height;

    const { x: tx, y: ty } = window.GestureUtils.getSmoothedPointer(targetX, targetY);
    const gesture = window.GestureUtils.getStableGesture(APP_STATE.landmarks);

    window.UI.updateCursor(tx, ty, APP_STATE.brushSize, true);

    handleFistClear(gesture);
    handleTransitions(gesture);
    processLogicRender(gesture, tx, ty);
  } else {
    if (APP_STATE.mode === 'SHAPING') finalizeShape();

    if (APP_STATE.strokeActive && ['DRAWING', 'ERASING'].includes(APP_STATE.mode)) {
      pushHistory();
    }

    APP_STATE.strokeActive = false;
    window.UI.updateCursor(0, 0, 0, false);
    window.GestureUtils.resetSmoothing();
    APP_STATE.lastPosition = null;
    APP_STATE.fistStart = null;
  }

  requestAnimationFrame(updateFrame);
}

function init() {
  window.UI.updateColor(APP_STATE.colors[APP_STATE.colorIndex]);
  window.UI.updateShape(APP_STATE.shapes[APP_STATE.shapeIndex]);
  window.UI.updateBrushSizePreview(APP_STATE.brushSize);
  window.UI.updateMode(APP_STATE.mode, APP_STATE.colors[APP_STATE.colorIndex]);

  pushHistory();

  document.getElementById('btn-undo').addEventListener('click', undo);
  document.getElementById('btn-redo').addEventListener('click', redo);
  document.getElementById('btn-clear').addEventListener('click', () => clearCanvas());
  document.getElementById('btn-save-png').addEventListener('click', savePNG);
  document.getElementById('btn-save-pdf').addEventListener('click', savePDF);
  document.getElementById('btn-voice').addEventListener('click', toggleVoice);
  document.getElementById('btn-presentation').addEventListener('click', togglePresentation);
  document.getElementById('background-select').addEventListener('change', e => setBackground(e.target.value));

  window.addEventListener('resize', resizeCanvas);

  window.MediaPipeManager.setCallback(landmarks => {
    APP_STATE.landmarks = landmarks;
  });

  window.MediaPipeManager.init();

  requestAnimationFrame(updateFrame);
}

init();