class UIUtils {
  constructor() {
    this.modeText = document.getElementById('mode-text');
    this.shapeText = document.getElementById('shape-text');
    this.sizeDot = document.getElementById('size-dot');
    this.colorPreview = document.getElementById('color-preview');
    this.cursor = document.getElementById('cursor');
    this.aiText = document.getElementById('ai-text');
  }

  updateMode(mode, color) {
    this.modeText.innerText = mode;
    this.cursor.style.backgroundColor = mode === 'ERASING' ? '#ff5555' : color;
  }

  updateShape(shape) {
    this.shapeText.innerText = shape;
  }

  updateColor(color) {
    this.colorPreview.style.backgroundColor = color;
    this.cursor.style.backgroundColor = color;
  }

  updateBrushSizePreview(size) {
    const displaySize = Math.max(2, Math.min(size, 30));
    this.sizeDot.style.width = displaySize + 'px';
    this.sizeDot.style.height = displaySize + 'px';
  }

  updateCursor(x, y, size, active) {
    if (!active) {
      this.cursor.style.display = 'none';
      return;
    }

    this.cursor.style.display = 'block';
    this.cursor.style.left = x + 'px';
    this.cursor.style.top = y + 'px';
    this.cursor.style.width = Math.max(size, 8) + 'px';
    this.cursor.style.height = Math.max(size, 8) + 'px';
  }

  say(message) {
    this.aiText.innerText = message;
  }
}

window.UI = new UIUtils();