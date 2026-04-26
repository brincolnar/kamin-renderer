import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { canvasToBlob } from "../domain/imageEditing";

const normalizeModel = (model) => {
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const maxDimension = Math.max(size.x, size.y, size.z) || 1;

  model.position.set(-center.x, -center.y, -center.z);
  model.scale.setScalar(1.25 / maxDimension);
  model.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      if (child.material) {
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        for (const material of materials) {
          material.side = THREE.DoubleSide;
          material.transparent = false;
          material.opacity = 1;
          material.alphaTest = 0;
          material.depthWrite = true;
          material.needsUpdate = true;
        }
      }
    }
  });
};

const applyCatalogOrientation = (content, orientation = {}) => {
  content.rotation.set(
    THREE.MathUtils.degToRad(orientation.x || 0),
    THREE.MathUtils.degToRad(orientation.y || 0),
    THREE.MathUtils.degToRad(orientation.z || 0),
  );
};

const recenterModel = (model) => {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  model.position.sub(center);
};

const ModelPlacement = forwardRef(function ModelPlacement(
  { model, onLoadError, onTransformChange, roomUrl, transform },
  ref,
) {
  const canvasRef = useRef(null);
  const imageRef = useRef(null);
  const rendererRef = useRef(null);
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const modelRef = useRef(null);
  const dragRef = useRef(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useImperativeHandle(ref, () => ({
    async exportComposite() {
      if (!canvasRef.current || !imageRef.current || !rendererRef.current) {
        throw new Error("3D placement is not ready.");
      }

      renderScene();
      const compositeCanvas = document.createElement("canvas");
      compositeCanvas.width = imageRef.current.naturalWidth;
      compositeCanvas.height = imageRef.current.naturalHeight;
      const context = compositeCanvas.getContext("2d");

      context.drawImage(imageRef.current, 0, 0, compositeCanvas.width, compositeCanvas.height);
      context.drawImage(canvasRef.current, 0, 0, compositeCanvas.width, compositeCanvas.height);

      return canvasToBlob(compositeCanvas);
    },
  }));

  const renderScene = () => {
    if (!rendererRef.current || !sceneRef.current || !cameraRef.current) {
      return;
    }

    if (modelRef.current) {
      modelRef.current.position.x = transform.x * 4;
      modelRef.current.position.y = transform.y * 3;
      modelRef.current.rotation.set(
        THREE.MathUtils.degToRad(transform.rotationX || 0),
        THREE.MathUtils.degToRad(transform.rotationY || 0),
        THREE.MathUtils.degToRad(transform.rotationZ || 0),
      );
      modelRef.current.scale.setScalar(transform.scale);
    }

    rendererRef.current.render(sceneRef.current, cameraRef.current);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return undefined;
    }

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      canvas,
      preserveDrawingBuffer: true,
    });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.OrthographicCamera(-2, 2, 1.5, -1.5, 0.1, 100);
    camera.position.set(0, 0.6, 6);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    scene.add(new THREE.AmbientLight(0xffffff, 1.7));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.6);
    keyLight.position.set(2.5, 4, 5);
    scene.add(keyLight);

    const resizeRenderer = () => {
      const bounds = imageRef.current?.getBoundingClientRect();
      if (!bounds?.width || !bounds?.height) {
        return;
      }

      renderer.setSize(bounds.width, bounds.height, false);
      const aspect = bounds.width / bounds.height;
      camera.left = -2 * aspect;
      camera.right = 2 * aspect;
      camera.top = 2;
      camera.bottom = -2;
      camera.updateProjectionMatrix();
      renderScene();
    };

    const observer = new ResizeObserver(resizeRenderer);
    if (imageRef.current) {
      observer.observe(imageRef.current);
    }

    window.addEventListener("resize", resizeRenderer);
    resizeRenderer();

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", resizeRenderer);
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    if (!model || !sceneRef.current) {
      return undefined;
    }

    setIsLoaded(false);
    if (modelRef.current) {
      sceneRef.current.remove(modelRef.current);
      modelRef.current = null;
    }

    let isCancelled = false;
    const loader = new GLTFLoader();
    loader.load(
      model.modelUrl,
      (gltf) => {
        if (isCancelled) {
          return;
        }

        const content = gltf.scene;
        normalizeModel(content);
        applyCatalogOrientation(content, model.orientation);
        recenterModel(content);

        const placementGroup = new THREE.Group();
        placementGroup.add(content);
        modelRef.current = placementGroup;
        sceneRef.current.add(placementGroup);
        setIsLoaded(true);
        renderScene();
      },
      undefined,
      () => {
        if (!isCancelled) {
          onLoadError?.();
        }
      },
    );

    return () => {
      isCancelled = true;
    };
  }, [model, onLoadError]);

  useEffect(() => {
    renderScene();
  }, [transform]);

  const updateFromPointer = (event) => {
    if (!dragRef.current || !imageRef.current) {
      return;
    }

    const bounds = imageRef.current.getBoundingClientRect();
    const deltaX = (event.clientX - dragRef.current.clientX) / bounds.width;
    const deltaY = (event.clientY - dragRef.current.clientY) / bounds.height;

    onTransformChange({
      ...transform,
      x: Math.max(-0.7, Math.min(0.7, dragRef.current.x + deltaX)),
      y: Math.max(-0.55, Math.min(0.55, dragRef.current.y - deltaY)),
    });
  };

  const handlePointerDown = (event) => {
    if (!isLoaded) {
      return;
    }

    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = {
      clientX: event.clientX,
      clientY: event.clientY,
      x: transform.x,
      y: transform.y,
    };
  };

  const handlePointerUp = (event) => {
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    dragRef.current = null;
  };

  return (
    <div className="placement-stage">
      <img ref={imageRef} src={roomUrl} alt="" onLoad={renderScene} />
      <canvas
        ref={canvasRef}
        className="three-canvas"
        onPointerDown={handlePointerDown}
        onPointerLeave={handlePointerUp}
        onPointerMove={updateFromPointer}
        onPointerUp={handlePointerUp}
      />
      {!isLoaded ? <div className="placement-loading">Loading model...</div> : null}
    </div>
  );
});

export default ModelPlacement;
