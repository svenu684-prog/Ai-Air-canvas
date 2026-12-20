function getDistance(p1, p2) {
  const dx = p1.x - p2.x;
  const dy = p1.y - p2.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function getFingersExtended(landmarks) {
  const thumb = getDistance(landmarks[4], landmarks[17]) > getDistance(landmarks[3], landmarks[17]) * 1.1;
  const index = getDistance(landmarks[8], landmarks[0]) > getDistance(landmarks[6], landmarks[0]);
  const middle = getDistance(landmarks[12], landmarks[0]) > getDistance(landmarks[10], landmarks[0]);
  const ring = getDistance(landmarks[16], landmarks[0]) > getDistance(landmarks[14], landmarks[0]);
  const pinky = getDistance(landmarks[20], landmarks[0]) > getDistance(landmarks[18], landmarks[0]);
  return [thumb, index, middle, ring, pinky];
}

function detectRawGesture(landmarks) {
  const [thumb, index, middle, ring, pinky] = getFingersExtended(landmarks);

  if (!index && !middle && !ring && !pinky) return 'FIST';
  if (index && middle && ring && pinky) return 'PALM';
  if (index && middle && ring && !pinky) return 'THREE_FINGERS';
  if (index && middle && !ring && !pinky) return 'V_SHAPE';
  if (index && !middle && !ring && !pinky) return thumb ? 'PINCH' : 'DRAW';

  return 'IDLE';
}

let currentStableGesture = 'IDLE';
let pendingGesture = 'IDLE';
let gestureConfidenceCount = 0;

function getStableGesture(landmarks) {
  const rawGesture = detectRawGesture(landmarks);

  if (rawGesture === pendingGesture) {
    gestureConfidenceCount++;
    if (gestureConfidenceCount >= 3) currentStableGesture = pendingGesture;
  } else {
    pendingGesture = rawGesture;
    gestureConfidenceCount = 1;
  }

  return currentStableGesture;
}

let smoothedX = null;
let smoothedY = null;
const EMA_ALPHA = 0.35;

function resetSmoothing() {
  smoothedX = null;
  smoothedY = null;
}

function getSmoothedPointer(rawX, rawY) {
  if (smoothedX === null || smoothedY === null) {
    smoothedX = rawX;
    smoothedY = rawY;
  } else {
    smoothedX = EMA_ALPHA * rawX + (1 - EMA_ALPHA) * smoothedX;
    smoothedY = EMA_ALPHA * rawY + (1 - EMA_ALPHA) * smoothedY;
  }

  return { x: smoothedX, y: smoothedY };
}

const lastGestureTimeMs = {};

function isDebounced(name, cooldownMs = 1000) {
  const now = Date.now();

  if (!lastGestureTimeMs[name] || now - lastGestureTimeMs[name] > cooldownMs) {
    lastGestureTimeMs[name] = now;
    return true;
  }

  return false;
}

window.GestureUtils = {
  getStableGesture,
  getSmoothedPointer,
  resetSmoothing,
  getDistance,
  isDebounced
};