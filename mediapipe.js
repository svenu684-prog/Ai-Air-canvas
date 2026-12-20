const videoElement = document.getElementById('webcam');
const cameraFeedCanvas = document.getElementById('camera-feed');
const cameraFeedCtx = cameraFeedCanvas.getContext('2d');

cameraFeedCanvas.width = 240;
cameraFeedCanvas.height = 180;

let onLandmarksResult = null;

function setLandmarksCallback(callback) {
  onLandmarksResult = callback;
}

function onResults(results) {
  cameraFeedCtx.save();
  cameraFeedCtx.clearRect(0, 0, cameraFeedCanvas.width, cameraFeedCanvas.height);
  cameraFeedCtx.translate(cameraFeedCanvas.width, 0);
  cameraFeedCtx.scale(-1, 1);

  if (results.image) {
    cameraFeedCtx.drawImage(results.image, 0, 0, cameraFeedCanvas.width, cameraFeedCanvas.height);
  }

  if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
    for (const landmarks of results.multiHandLandmarks) {
      drawConnectors(cameraFeedCtx, landmarks, HAND_CONNECTIONS, {
        color: '#00ff88',
        lineWidth: 2
      });

      drawLandmarks(cameraFeedCtx, landmarks, {
        color: '#ffffff',
        lineWidth: 1,
        radius: 2
      });
    }
  }

  cameraFeedCtx.restore();

  if (onLandmarksResult) {
    onLandmarksResult(results.multiHandLandmarks?.[0] || null);
  }
}

async function initMediaPipe() {
  if (!window.Hands || !window.Camera) {
    document.getElementById('status-indicator').innerText = 'MediaPipe CDN Load Error';
    document.getElementById('status-indicator').style.color = '#ff5555';
    return;
  }

  const hands = new window.Hands({
    locateFile: file => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
  });

  hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.6,
    minTrackingConfidence: 0.7
  });

  hands.onResults(onResults);

  const camera = new window.Camera(videoElement, {
    onFrame: async () => {
      await hands.send({ image: videoElement });
    },
    width: 640,
    height: 480
  });

  try {
    await camera.start();
    document.getElementById('status-indicator').innerText = 'AI System Active';
    document.getElementById('status-indicator').style.color = '#00ff88';
  } catch (error) {
    console.error(error);
    document.getElementById('status-indicator').innerText = 'Camera Access Error';
    document.getElementById('status-indicator').style.color = '#ff5555';
  }
}

window.MediaPipeManager = {
  init: initMediaPipe,
  setCallback: setLandmarksCallback
};