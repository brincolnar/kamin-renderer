export const DEFAULT_BRUSH_SIZE = 56;

export const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

export const canvasToBlob = (canvas, type = "image/png") =>
  new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Canvas export failed."));
        return;
      }

      resolve(blob);
    }, type);
  });

export const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Image could not be loaded."));
    image.src = src;
  });

const hasTransparentPixels = (canvas) => {
  const context = canvas.getContext("2d");
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;

  for (let index = 3; index < pixels.length; index += 4) {
    if (pixels[index] === 0) {
      return true;
    }
  }

  return false;
};

export const drawStroke = (context, stroke, width, height) => {
  if (!stroke.points.length) {
    return;
  }

  const brushRadius = Math.max(4, (stroke.brushSize / 2) * (width / stroke.displayWidth));
  const firstPoint = stroke.points[0];

  context.beginPath();
  context.lineCap = "round";
  context.lineJoin = "round";
  context.lineWidth = brushRadius * 2;
  context.moveTo(firstPoint.x * width, firstPoint.y * height);

  for (let index = 1; index < stroke.points.length; index += 1) {
    const point = stroke.points[index];
    context.lineTo(point.x * width, point.y * height);
  }

  context.stroke();

  if (stroke.points.length === 1) {
    context.beginPath();
    context.arc(firstPoint.x * width, firstPoint.y * height, brushRadius, 0, Math.PI * 2);
    context.fill();
  }
};

export const imageUrlToBlob = async (imageUrl) => {
  const image = await loadImage(imageUrl);
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvasToBlob(canvas);
};

export const buildEditAssets = async (imageUrl, maskStrokes) => {
  const image = await loadImage(imageUrl);
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);

  const maskedCanvas = document.createElement("canvas");
  maskedCanvas.width = image.naturalWidth;
  maskedCanvas.height = image.naturalHeight;
  const maskedContext = maskedCanvas.getContext("2d");
  maskedContext.drawImage(image, 0, 0, maskedCanvas.width, maskedCanvas.height);
  maskedContext.save();
  maskedContext.globalCompositeOperation = "destination-out";
  maskedContext.strokeStyle = "rgba(0, 0, 0, 1)";
  maskedContext.fillStyle = "rgba(0, 0, 0, 1)";

  for (const stroke of maskStrokes) {
    drawStroke(maskedContext, stroke, maskedCanvas.width, maskedCanvas.height);
  }

  maskedContext.restore();

  return {
    roomImageBlob: await canvasToBlob(canvas),
    maskImageBlob: await canvasToBlob(maskedCanvas),
    maskHasTransparency: hasTransparentPixels(maskedCanvas),
  };
};
