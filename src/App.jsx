import { useEffect, useRef, useState } from "react";

const FIREPLACE_PROMPT = "Place a cozy fireplace in the marked area.";

const DEFAULT_BRUSH_SIZE = 56;

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function canvasToBlob(canvas, type = "image/png") {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Canvas export failed."));
        return;
      }

      resolve(blob);
    }, type);
  });
}

function hasTransparentPixels(maskedCanvas) {
  const context = maskedCanvas.getContext("2d");
  const alphaValues = context.getImageData(
    0,
    0,
    maskedCanvas.width,
    maskedCanvas.height,
  ).data;

  for (let index = 3; index < alphaValues.length; index += 4) {
    if (alphaValues[index] === 0) {
      return true;
    }
  }

  return false;
}

function drawStroke(context, stroke, width, height) {
  if (!stroke.points.length) {
    return;
  }

  const brushRadius = Math.max(4, (stroke.brushSize / 2) * (width / stroke.displayWidth));
  context.beginPath();
  context.lineCap = "round";
  context.lineJoin = "round";
  context.lineWidth = brushRadius * 2;

  const firstPoint = stroke.points[0];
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
}

async function buildMaskPreviewBlob(maskedCanvas) {
  const previewCanvas = document.createElement("canvas");
  previewCanvas.width = maskedCanvas.width;
  previewCanvas.height = maskedCanvas.height;
  const context = previewCanvas.getContext("2d");
  const tileSize = Math.max(24, Math.round(maskedCanvas.width / 32));

  for (let y = 0; y < previewCanvas.height; y += tileSize) {
    for (let x = 0; x < previewCanvas.width; x += tileSize) {
      const isDark = ((x / tileSize) + (y / tileSize)) % 2 === 0;
      context.fillStyle = isDark ? "#d7d7d7" : "#f5f5f5";
      context.fillRect(x, y, tileSize, tileSize);
    }
  }

  context.drawImage(maskedCanvas, 0, 0);
  return canvasToBlob(previewCanvas);
}

async function buildEditAssets(image, maskStrokes) {
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;

  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const roomImageBlob = await canvasToBlob(canvas);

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

  const maskImageBlob = await canvasToBlob(maskedCanvas);
  const maskPreviewBlob = await buildMaskPreviewBlob(maskedCanvas);
  const maskHasTransparency = hasTransparentPixels(maskedCanvas);

  return { roomImageBlob, maskImageBlob, maskPreviewBlob, maskHasTransparency };
}

function downloadBlob(blob, filename) {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
}

export default function App() {
  const [roomFile, setRoomFile] = useState(null);
  const [roomUrl, setRoomUrl] = useState("");
  const [fireplaceReferenceFile, setFireplaceReferenceFile] = useState(null);
  const [fireplaceReferenceUrl, setFireplaceReferenceUrl] = useState("");
  const [maskStrokes, setMaskStrokes] = useState([]);
  const [resultUrl, setResultUrl] = useState("");
  const [status, setStatus] = useState("Upload a room image to start.");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPainting, setIsPainting] = useState(false);
  const [brushSize, setBrushSize] = useState(DEFAULT_BRUSH_SIZE);
  const imageFrameRef = useRef(null);
  const imageRef = useRef(null);

  useEffect(() => {
    return () => {
      if (roomUrl) {
        URL.revokeObjectURL(roomUrl);
      }

      if (fireplaceReferenceUrl) {
        URL.revokeObjectURL(fireplaceReferenceUrl);
      }
    };
  }, [fireplaceReferenceUrl, roomUrl]);

  function setReferenceImage(file) {
    if (fireplaceReferenceUrl) {
      URL.revokeObjectURL(fireplaceReferenceUrl);
    }

    setFireplaceReferenceFile(file);
    setFireplaceReferenceUrl(file ? URL.createObjectURL(file) : "");
  }

  function handleFileChange(event) {
    const nextFile = event.target.files?.[0];
    if (!nextFile) {
      return;
    }

    if (roomUrl) {
      URL.revokeObjectURL(roomUrl);
    }

    setRoomFile(nextFile);
    setRoomUrl(URL.createObjectURL(nextFile));
    setMaskStrokes([]);
    setResultUrl("");
    setStatus("Paint over the fireplace area directly on the image.");
  }

  function handleReferenceFileChange(event) {
    const nextFile = event.target.files?.[0];
    if (!nextFile) {
      return;
    }

    setReferenceImage(nextFile);
    setStatus("Reference fireplace added. Paint the room area where it should appear.");
  }

  function handleReferencePaste(event) {
    const pastedImage = Array.from(event.clipboardData?.items ?? []).find((item) =>
      item.type.startsWith("image/"),
    );

    if (!pastedImage) {
      return;
    }

    event.preventDefault();
    const file = pastedImage.getAsFile();
    if (!file) {
      return;
    }

    setReferenceImage(file);
    setStatus("Reference fireplace pasted. Paint the room area where it should appear.");
  }

  function pointerPosition(event) {
    const bounds =
      imageRef.current?.getBoundingClientRect() ??
      imageFrameRef.current?.getBoundingClientRect();
    if (!bounds) {
      return null;
    }

    return {
      x: clamp((event.clientX - bounds.left) / bounds.width, 0, 1),
      y: clamp((event.clientY - bounds.top) / bounds.height, 0, 1),
      displayWidth: bounds.width,
    };
  }

  function handlePointerDown(event) {
    if (!roomUrl) {
      return;
    }

    const position = pointerPosition(event);
    if (!position) {
      return;
    }

    event.currentTarget.setPointerCapture?.(event.pointerId);
    setIsPainting(true);
    setMaskStrokes((currentStrokes) => [
      ...currentStrokes,
      {
        brushSize,
        displayWidth: position.displayWidth,
        points: [{ x: position.x, y: position.y }],
      },
    ]);
  }

  function handlePointerMove(event) {
    if (!isPainting) {
      return;
    }

    const position = pointerPosition(event);
    if (!position) {
      return;
    }

    setMaskStrokes((currentStrokes) => {
      if (!currentStrokes.length) {
        return currentStrokes;
      }

      const nextStrokes = [...currentStrokes];
      const activeStroke = nextStrokes[nextStrokes.length - 1];
      nextStrokes[nextStrokes.length - 1] = {
        ...activeStroke,
        points: [...activeStroke.points, { x: position.x, y: position.y }],
      };
      return nextStrokes;
    });
  }

  function handlePointerUp(event) {
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    setIsPainting(false);
  }

  function clearMask() {
    setMaskStrokes([]);
    setStatus("Mask cleared. Paint the fireplace area again.");
  }

  function clearReferenceImage() {
    setReferenceImage(null);
    setStatus("Reference fireplace removed.");
  }

  async function handleGenerate() {
    if (!roomFile || !imageRef.current) {
      setStatus("Please upload a room image first.");
      return;
    }

    if (!maskStrokes.length) {
      setStatus("Paint the fireplace area before generating.");
      return;
    }

    try {
      setIsGenerating(true);
      setStatus("Generating fireplace placement...");
      setResultUrl("");

      const {
        roomImageBlob,
        maskImageBlob,
        maskPreviewBlob,
        maskHasTransparency,
      } = await buildEditAssets(imageRef.current, maskStrokes);

      if (!maskHasTransparency) {
        throw new Error("Generated mask is missing transparent alpha in the painted area.");
      }

      downloadBlob(maskImageBlob, "fireplace-mask.png");
      downloadBlob(maskPreviewBlob, "fireplace-mask-preview.png");

      const formData = new FormData();
      formData.append("roomImage", roomImageBlob, "room.png");
      formData.append("maskImage", maskImageBlob, "mask.png");
      formData.append("fireplacePrompt", FIREPLACE_PROMPT);
      if (fireplaceReferenceFile) {
        formData.append("fireplaceReferenceImage", fireplaceReferenceFile);
      }
      formData.append("imageWidth", String(imageRef.current.naturalWidth));
      formData.append("imageHeight", String(imageRef.current.naturalHeight));

      const response = await fetch("/api/render-fireplace", {
        method: "POST",
        body: formData,
      });

      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.error ?? "Generation failed.");
      }

      setResultUrl(payload.imageUrl);
      setStatus("Fireplace generated. Paint a new mask and try again if needed.");
    } catch (error) {
      setStatus(error.message);
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <main className="page-shell">
      <section className="hero-card">
        <div className="hero-copy">
          <p className="eyebrow">Fireplace Visualizer</p>
          <h1>Stage a fireplace directly inside a real room photo.</h1>
          <p className="hero-text">
            Upload a room, paint the target area freely, and let Gemini create a
            realistic fireplace mockup in place.
          </p>
        </div>
        <div className="control-panel">
          <label className="field">
            <span>1. Upload room image</span>
            <input
              className="file-input"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
            />
          </label>

          <label className="field">
            <span>2. Brush size</span>
            <input
              type="range"
              min="16"
              max="180"
              value={brushSize}
              onChange={(event) => setBrushSize(Number(event.target.value))}
            />
          </label>

          <label className="field">
            <span>Optional fireplace reference image</span>
            <input
              className="file-input"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleReferenceFileChange}
            />
          </label>

          <div
            className="paste-panel"
            onPaste={handleReferencePaste}
            tabIndex={0}
            role="button"
          >
            <strong>Paste fireplace image</strong>
            <span>Click this area and paste an image with `Cmd/Ctrl+V`.</span>
            {fireplaceReferenceFile ? (
              <button
                className="secondary-button"
                type="button"
                onClick={clearReferenceImage}
                disabled={isGenerating}
              >
                Remove reference image
              </button>
            ) : null}
          </div>

          <button
            className="secondary-button"
            type="button"
            onClick={clearMask}
            disabled={!maskStrokes.length || isGenerating}
          >
            Clear painted mask
          </button>

          <button
            className="generate-button"
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating || !roomFile}
          >
            {isGenerating ? "Rendering..." : "3. Generate fireplace"}
          </button>

          <p className="status-text">{status}</p>
        </div>
      </section>

      <section className="workspace-grid">
        <article className="canvas-card">
          <div className="section-heading">
            <h2>Room image</h2>
            <p>Paint directly over the area where the fireplace should appear.</p>
          </div>
          <div
            className={`image-stage ${roomUrl ? "is-ready" : ""}`}
            ref={imageFrameRef}
          >
            {roomUrl ? (
              <div className="image-preview-shell">
                <img ref={imageRef} src={roomUrl} alt="Uploaded room" />
                <svg
                  className="mask-overlay"
                  viewBox="0 0 1000 1000"
                  preserveAspectRatio="none"
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerLeave={handlePointerUp}
                >
                  {maskStrokes.map((stroke, index) => (
                    <g key={`${index}-${stroke.points.length}`}>
                      {stroke.points.length === 1 ? (
                        <circle
                          cx={stroke.points[0].x * 1000}
                          cy={stroke.points[0].y * 1000}
                          r={(stroke.brushSize / stroke.displayWidth) * 500}
                        />
                      ) : (
                        <polyline
                          fill="none"
                          points={stroke.points
                            .map((point) => `${point.x * 1000},${point.y * 1000}`)
                            .join(" ")}
                          strokeWidth={(stroke.brushSize / stroke.displayWidth) * 1000}
                        />
                      )}
                    </g>
                  ))}
                </svg>
              </div>
            ) : (
              <div className="empty-state">
                <strong>Room preview</strong>
                <span>Upload an image to start painting the fireplace mask.</span>
              </div>
            )}
          </div>
        </article>

        <article className="canvas-card">
          <div className="section-heading">
            <h2>Rendered result</h2>
            <p>The generated mockup will appear here.</p>
          </div>
          <div className="image-stage is-result">
            {resultUrl ? (
              <img src={resultUrl} alt="Room with generated fireplace" />
            ) : (
              <div className="empty-state">
                <strong>Awaiting render</strong>
                <span>The generated fireplace scene will appear after rendering.</span>
              </div>
            )}
          </div>

          {fireplaceReferenceUrl ? (
            <div className="reference-preview">
              <div className="section-heading">
                <h2>Reference fireplace</h2>
                <p>The model will receive this as an extra input image.</p>
              </div>
              <div className="reference-image-shell">
                <img src={fireplaceReferenceUrl} alt="Reference fireplace" />
              </div>
            </div>
          ) : null}
        </article>
      </section>
    </main>
  );
}
