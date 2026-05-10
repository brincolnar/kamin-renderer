import { forwardRef, useImperativeHandle, useRef } from "react";
import { canvasToBlob, clamp, loadImage } from "../domain/imageEditing";

const PADDING_RATIO = 0.08;

const drawPlacedProduct = (context, productImage, width, height, transform) => {
  const productWidth = transform.scale * width;
  const productHeight = productWidth * (productImage.naturalHeight / productImage.naturalWidth);
  const left = transform.x * width - productWidth / 2;
  const top = transform.y * height - productHeight / 2;

  context.drawImage(productImage, left, top, productWidth, productHeight);

  return {
    height: productHeight,
    left,
    top,
    width: productWidth,
  };
};

const ImagePlacement = forwardRef(function ImagePlacement(
  { disabled = false, emptyLabel, onTransformChange, product, roomUrl, transform },
  ref,
) {
  const dragRef = useRef(null);
  const imageRef = useRef(null);

  useImperativeHandle(ref, () => ({
    async exportEditAssets() {
      if (!roomUrl || !product?.imagePath) {
        throw new Error("Placement is not ready.");
      }

      const roomImage = await loadImage(roomUrl);
      const productImage = await loadImage(product.imagePath);
      const width = roomImage.naturalWidth;
      const height = roomImage.naturalHeight;
      const roomCanvas = document.createElement("canvas");
      roomCanvas.width = width;
      roomCanvas.height = height;
      roomCanvas.getContext("2d").drawImage(roomImage, 0, 0, width, height);

      const compositeCanvas = document.createElement("canvas");
      compositeCanvas.width = width;
      compositeCanvas.height = height;
      const compositeContext = compositeCanvas.getContext("2d");
      compositeContext.drawImage(roomImage, 0, 0, width, height);
      const placedBounds = drawPlacedProduct(
        compositeContext,
        productImage,
        width,
        height,
        transform,
      );

      const maskCanvas = document.createElement("canvas");
      maskCanvas.width = width;
      maskCanvas.height = height;
      const maskContext = maskCanvas.getContext("2d");
      maskContext.drawImage(roomImage, 0, 0, width, height);
      maskContext.save();
      maskContext.globalCompositeOperation = "destination-out";
      const padding = placedBounds.width * PADDING_RATIO;
      maskContext.fillRect(
        placedBounds.left - padding,
        placedBounds.top - padding,
        placedBounds.width + padding * 2,
        placedBounds.height + padding * 2,
      );
      maskContext.restore();

      return {
        compositeImageBlob: await canvasToBlob(compositeCanvas),
        maskImageBlob: await canvasToBlob(maskCanvas),
        roomImageBlob: await canvasToBlob(roomCanvas),
      };
    },
  }));

  const moveFromPointer = (event) => {
    const bounds = imageRef.current?.getBoundingClientRect();
    if (!bounds) {
      return;
    }

    onTransformChange({
      ...transform,
      x: clamp((event.clientX - bounds.left) / bounds.width, 0.05, 0.95),
      y: clamp((event.clientY - bounds.top) / bounds.height, 0.05, 0.95),
    });
  };

  const handlePointerDown = (event) => {
    if (disabled || !roomUrl) {
      return;
    }

    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = true;
    moveFromPointer(event);
  };

  const handlePointerMove = (event) => {
    if (!dragRef.current || disabled) {
      return;
    }

    moveFromPointer(event);
  };

  const handlePointerUp = (event) => {
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    dragRef.current = false;
  };

  return (
    <div className={`placement-image-stage ${roomUrl ? "is-ready" : ""}`}>
      {roomUrl ? (
        <div
          className="placement-image-shell"
          onPointerDown={handlePointerDown}
          onPointerLeave={handlePointerUp}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
        >
          <img ref={imageRef} className="placement-room-image" src={roomUrl} alt="" />
          {product ? (
            <img
              className="placed-fireplace-image"
              src={product.imagePath}
              alt={product.name}
              style={{
                left: `${transform.x * 100}%`,
                top: `${transform.y * 100}%`,
                width: `${transform.scale * 100}%`,
              }}
            />
          ) : null}
        </div>
      ) : (
        <div className="empty-state">
          <strong>{emptyLabel}</strong>
        </div>
      )}
    </div>
  );
});

export default ImagePlacement;
