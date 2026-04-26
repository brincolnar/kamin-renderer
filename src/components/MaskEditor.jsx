import { useRef, useState } from "react";
import { clamp } from "../domain/imageEditing";

export default function MaskEditor({
  brushSize,
  disabled = false,
  emptyLabel,
  imageAlt,
  imageUrl,
  onStrokesChange,
  strokes,
}) {
  const [isPainting, setIsPainting] = useState(false);
  const frameRef = useRef(null);
  const imageRef = useRef(null);

  const pointerPosition = (event) => {
    const bounds =
      imageRef.current?.getBoundingClientRect() ?? frameRef.current?.getBoundingClientRect();

    if (!bounds) {
      return null;
    }

    return {
      x: clamp((event.clientX - bounds.left) / bounds.width, 0, 1),
      y: clamp((event.clientY - bounds.top) / bounds.height, 0, 1),
      displayWidth: bounds.width,
    };
  };

  const handlePointerDown = (event) => {
    if (disabled || !imageUrl) {
      return;
    }

    const position = pointerPosition(event);
    if (!position) {
      return;
    }

    event.currentTarget.setPointerCapture?.(event.pointerId);
    setIsPainting(true);
    onStrokesChange([
      ...strokes,
      {
        brushSize,
        displayWidth: position.displayWidth,
        points: [{ x: position.x, y: position.y }],
      },
    ]);
  };

  const handlePointerMove = (event) => {
    if (!isPainting || disabled) {
      return;
    }

    const position = pointerPosition(event);
    if (!position || !strokes.length) {
      return;
    }

    const nextStrokes = [...strokes];
    const activeStroke = nextStrokes[nextStrokes.length - 1];
    nextStrokes[nextStrokes.length - 1] = {
      ...activeStroke,
      points: [...activeStroke.points, { x: position.x, y: position.y }],
    };
    onStrokesChange(nextStrokes);
  };

  const handlePointerUp = (event) => {
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    setIsPainting(false);
  };

  return (
    <div className={`image-stage ${imageUrl ? "is-ready" : ""}`} ref={frameRef}>
      {imageUrl ? (
        <div className="image-preview-shell">
          <img ref={imageRef} src={imageUrl} alt={imageAlt} />
          <svg
            aria-hidden="true"
            className="mask-overlay"
            onPointerDown={handlePointerDown}
            onPointerLeave={handlePointerUp}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            preserveAspectRatio="none"
            viewBox="0 0 1000 1000"
          >
            {strokes.map((stroke, index) => (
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
          <strong>{emptyLabel}</strong>
        </div>
      )}
    </div>
  );
}
