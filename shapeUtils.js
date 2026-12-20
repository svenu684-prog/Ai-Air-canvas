function computeBoundingBox(points) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const p of points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }

  return { minX, minY, maxX, maxY };
}

function autoCorrectShape(points, shapeType) {
  if (!points || points.length < 2) return null;

  const box = computeBoundingBox(points);
  const cx = (box.minX + box.maxX) / 2;
  const cy = (box.minY + box.maxY) / 2;
  const w = Math.max(1, box.maxX - box.minX);
  const h = Math.max(1, box.maxY - box.minY);

  if (shapeType === 'Circle') {
    return { type: 'Circle', cx, cy, r: Math.max(w, h) / 2 };
  }

  if (shapeType === 'Rectangle') {
    return { type: 'Rectangle', x: box.minX, y: box.minY, w, h };
  }

  if (shapeType === 'Triangle') {
    return {
      type: 'Triangle',
      p1: { x: cx, y: box.minY },
      p2: { x: box.minX, y: box.maxY },
      p3: { x: box.maxX, y: box.maxY }
    };
  }

  return {
    type: 'Line',
    p1: points[0],
    p2: points[points.length - 1]
  };
}

function drawAutoCorrectedShape(ctx, shape, color, lineWidth, dashed = false) {
  if (!shape) return;

  ctx.save();
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (dashed) ctx.setLineDash([8, 8]);

  if (shape.type === 'Circle') {
    ctx.arc(shape.cx, shape.cy, shape.r, 0, Math.PI * 2);
  }

  if (shape.type === 'Rectangle') {
    ctx.rect(shape.x, shape.y, shape.w, shape.h);
  }

  if (shape.type === 'Triangle') {
    ctx.moveTo(shape.p1.x, shape.p1.y);
    ctx.lineTo(shape.p2.x, shape.p2.y);
    ctx.lineTo(shape.p3.x, shape.p3.y);
    ctx.closePath();
  }

  if (shape.type === 'Line') {
    ctx.moveTo(shape.p1.x, shape.p1.y);
    ctx.lineTo(shape.p2.x, shape.p2.y);
  }

  ctx.stroke();
  ctx.restore();
}

window.ShapeUtils = {
  computeBoundingBox,
  autoCorrectShape,
  drawAutoCorrectedShape
};