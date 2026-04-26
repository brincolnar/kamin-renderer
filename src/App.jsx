import { useEffect, useMemo, useRef, useState } from "react";
import MaskEditor from "./components/MaskEditor";
import ModelPlacement from "./components/ModelPlacement";
import peciKeramikaLogoUrl from "./assets/peci-keramika-logo.svg";
import { productFireplaces } from "./domain/fireplaceCatalog";
import {
  DEFAULT_BRUSH_SIZE,
  buildEditAssets,
  imageUrlToBlob,
} from "./domain/imageEditing";
import { translations } from "./domain/translations";

const DEFAULT_MODEL = productFireplaces[0];

const fetchImageEdit = async (url, formData) => {
  const response = await fetch(url, {
    method: "POST",
    body: formData,
  });
  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.error ?? "Image edit failed.");
  }

  return payload.imageUrl;
};

const isSupportedImage = (file) =>
  ["image/jpeg", "image/png", "image/webp"].includes(file.type);

const downloadImageUrl = (imageUrl, filename) => {
  const link = document.createElement("a");
  link.href = imageUrl;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
};

export default function App() {
  const [language, setLanguage] = useState("sl");
  const t = translations[language];
  const [roomUrl, setRoomUrl] = useState("");
  const [baseRoomUrl, setBaseRoomUrl] = useState("");
  const [removalStrokes, setRemovalStrokes] = useState([]);
  const [brushSize, setBrushSize] = useState(DEFAULT_BRUSH_SIZE);
  const [removalPreviewUrl, setRemovalPreviewUrl] = useState("");
  const [status, setStatus] = useState(t.awaitingUpload);
  const [operation, setOperation] = useState("");
  const [selectedModelId, setSelectedModelId] = useState(DEFAULT_MODEL.id);
  const [modelTransform, setModelTransform] = useState(DEFAULT_MODEL.defaultTransform);
  const [polishedUrl, setPolishedUrl] = useState("");
  const placementRef = useRef(null);
  const roomObjectUrlRef = useRef("");
  const cleanedObjectUrlRef = useRef("");

  const selectedModel = useMemo(
    () => productFireplaces.find((model) => model.id === selectedModelId) ?? DEFAULT_MODEL,
    [selectedModelId],
  );
  const isBusy = Boolean(operation);
  const isCleanedRoomActive = Boolean(removalPreviewUrl && baseRoomUrl === removalPreviewUrl);

  useEffect(() => {
    setStatus((currentStatus) =>
      currentStatus === translations.en.awaitingUpload ||
      currentStatus === translations.sl.awaitingUpload
        ? t.awaitingUpload
        : currentStatus,
    );
  }, [t]);

  useEffect(
    () => () => {
      if (roomObjectUrlRef.current) {
        URL.revokeObjectURL(roomObjectUrlRef.current);
      }
      if (cleanedObjectUrlRef.current) {
        URL.revokeObjectURL(cleanedObjectUrlRef.current);
      }
    },
    [],
  );

  const resetGeneratedResults = () => {
    setPolishedUrl("");
  };

  const handleRoomUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    if (!isSupportedImage(file)) {
      setStatus(t.unsupportedFile);
      return;
    }

    if (roomObjectUrlRef.current) {
      URL.revokeObjectURL(roomObjectUrlRef.current);
    }
    if (cleanedObjectUrlRef.current) {
      URL.revokeObjectURL(cleanedObjectUrlRef.current);
      cleanedObjectUrlRef.current = "";
    }

    const nextRoomUrl = URL.createObjectURL(file);
    roomObjectUrlRef.current = nextRoomUrl;
    setRoomUrl(nextRoomUrl);
    setBaseRoomUrl(nextRoomUrl);
    setRemovalStrokes([]);
    setRemovalPreviewUrl("");
    resetGeneratedResults();
    setStatus(t.roomReady);
  };

  const handleCleanedUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    if (!isSupportedImage(file)) {
      setStatus(t.unsupportedFile);
      return;
    }

    if (cleanedObjectUrlRef.current) {
      URL.revokeObjectURL(cleanedObjectUrlRef.current);
    }

    const objectUrl = URL.createObjectURL(file);
    cleanedObjectUrlRef.current = objectUrl;
    setRemovalPreviewUrl(objectUrl);
    setBaseRoomUrl(objectUrl);
    resetGeneratedResults();
    setStatus(t.cleanedAccepted);
    event.target.value = "";
  };

  const removeFurniture = async () => {
    if (!baseRoomUrl) {
      setStatus(t.uploadFirst);
      return;
    }

    if (!removalStrokes.length) {
      setStatus(t.maskRequired);
      return;
    }

    try {
      setOperation("removal");
      setStatus(t.loadingRemoval);
      const { roomImageBlob, maskImageBlob, maskHasTransparency } = await buildEditAssets(
        roomUrl,
        removalStrokes,
      );

      if (!maskHasTransparency) {
        throw new Error(t.maskRequired);
      }

      const formData = new FormData();
      formData.append("roomImage", roomImageBlob, "room.png");
      formData.append("maskImage", maskImageBlob, "mask.png");
      const imageUrl = await fetchImageEdit("/api/remove-furniture", formData);
      if (cleanedObjectUrlRef.current) {
        URL.revokeObjectURL(cleanedObjectUrlRef.current);
        cleanedObjectUrlRef.current = "";
      }
      setRemovalPreviewUrl(imageUrl);
      setStatus(t.removalReady);
    } catch (error) {
      setStatus(error.message);
    } finally {
      setOperation("");
    }
  };

  const skipRemoval = () => {
    setBaseRoomUrl(roomUrl);
    setRemovalPreviewUrl("");
    setStatus(t.removalSkipped);
  };

  const acceptCleanedRoom = () => {
    if (!removalPreviewUrl) {
      return;
    }

    setBaseRoomUrl(removalPreviewUrl);
    resetGeneratedResults();
    setStatus(t.cleanedAccepted);
  };

  const removeCleanedRoom = () => {
    setBaseRoomUrl(roomUrl);
    resetGeneratedResults();
    setStatus(t.cleanedRemoved);
  };

  const downloadCleanedRoom = () => {
    if (!removalPreviewUrl) {
      return;
    }

    downloadImageUrl(removalPreviewUrl, "cleaned-room.png");
  };

  const downloadRender = () => {
    if (!polishedUrl) {
      return;
    }

    downloadImageUrl(polishedUrl, "kamin-render.png");
  };

  const selectModel = (model) => {
    setSelectedModelId(model.id);
    setModelTransform(model.defaultTransform);
    resetGeneratedResults();
  };

  const createRender = async () => {
    if (!selectedModel) {
      setStatus(t.modelRequired);
      return;
    }

    if (!baseRoomUrl) {
      setStatus(t.uploadFirst);
      return;
    }

    try {
      setOperation("render");
      setStatus(t.loadingRender);
      setPolishedUrl("");
      const blob = await placementRef.current.exportComposite();
      const baseImageBlob = await imageUrlToBlob(baseRoomUrl);
      const formData = new FormData();
      formData.append("roomImage", baseImageBlob, "room.png");
      formData.append("compositeImage", blob, "raw-composite.png");
      formData.append("modelName", selectedModel.name.en);
      const imageUrl = await fetchImageEdit("/api/polish-3d-composite", formData);
      setPolishedUrl(imageUrl);
      setStatus(t.renderReady);
    } catch (error) {
      setStatus(error.message);
    } finally {
      setOperation("");
    }
  };

  return (
    <main className="page-shell">
      <section className="top-band">
        <div className="hero-copy">
          <div className="brand-lockup">
            <img className="brand-logo" src={peciKeramikaLogoUrl} alt={t.brandName} />
          </div>
          <p className="eyebrow">{t.appName}</p>
          <h1>{t.headline}</h1>
          <p className="hero-text">{t.intro}</p>
          <ul className="brand-points" aria-label={t.brandPointsLabel}>
            <li>{t.heritagePoint}</li>
            <li>{t.productionPoint}</li>
            <li>{t.consultingPoint}</li>
          </ul>
        </div>

        <div className="control-panel">
          <label className="field">
            <span>{t.language}</span>
            <select value={language} onChange={(event) => setLanguage(event.target.value)}>
              <option value="en">{t.english}</option>
              <option value="sl">{t.slovenian}</option>
            </select>
          </label>

          <label className="field">
            <span>{t.uploadRoom}</span>
            <input
              className="file-input"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleRoomUpload}
            />
          </label>

          <label className="field">
            <span>{t.brushSize}</span>
            <input
              type="range"
              min="16"
              max="180"
              value={brushSize}
              onChange={(event) => setBrushSize(Number(event.target.value))}
            />
          </label>

          <p className="status-text" aria-live="polite">
            {status}
          </p>
        </div>
      </section>

      <section className="workflow-grid">
        <article className="panel panel-large">
          <div className="section-heading">
            <h2>{t.furnitureRemoval}</h2>
            <p>{t.furnitureRemovalCopy}</p>
          </div>
          <MaskEditor
            brushSize={brushSize}
            disabled={isBusy}
            emptyLabel={t.awaitingUpload}
            imageAlt={t.originalRoom}
            imageUrl={roomUrl}
            onStrokesChange={setRemovalStrokes}
            strokes={removalStrokes}
          />
          <div className="button-row">
            <button type="button" onClick={skipRemoval} disabled={!roomUrl || isBusy}>
              {t.skipRemoval}
            </button>
            <button
              type="button"
              className="primary-button"
              onClick={removeFurniture}
              disabled={!roomUrl || isBusy || !removalStrokes.length}
            >
              {operation === "removal" ? t.loadingRemoval : t.removeFurniture}
            </button>
            <button
              type="button"
              onClick={() => setRemovalStrokes([])}
              disabled={!removalStrokes.length || isBusy}
            >
              {t.clearMask}
            </button>
          </div>
        </article>

        <article className={`panel ${isCleanedRoomActive ? "is-active-base" : ""}`}>
          <div className="section-heading">
            <h2>{t.cleanedRoom}</h2>
            <p>
              {isCleanedRoomActive
                ? t.usingCleaned
                : removalPreviewUrl
                  ? t.removalReady
                  : t.awaitingResult}
            </p>
          </div>
          <div className="image-stage is-result">
            {removalPreviewUrl ? (
              <img src={removalPreviewUrl} alt={t.cleanedRoom} />
            ) : (
              <div className="empty-state">
                <strong>{t.awaitingResult}</strong>
              </div>
            )}
          </div>
          <div className="button-row">
            <button
              type="button"
              className={isCleanedRoomActive ? "active-cleaned-button" : ""}
              onClick={isCleanedRoomActive ? removeCleanedRoom : acceptCleanedRoom}
              disabled={!removalPreviewUrl || isBusy}
            >
              {isCleanedRoomActive ? t.removeCleaned : t.acceptCleaned}
            </button>
            <button type="button" onClick={downloadCleanedRoom} disabled={!removalPreviewUrl}>
              {t.downloadCleaned}
            </button>
            <label className={`button-like ${isBusy ? "is-disabled" : ""}`}>
              {t.uploadCleaned}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleCleanedUpload}
                disabled={isBusy}
              />
            </label>
            <button
              type="button"
              onClick={removeFurniture}
              disabled={!removalPreviewUrl || isBusy || !removalStrokes.length}
            >
              {t.tryAgain}
            </button>
            <button
              type="button"
              onClick={() => setStatus(t.furnitureRemovalCopy)}
              disabled={!removalPreviewUrl || isBusy}
            >
              {t.editMask}
            </button>
          </div>
        </article>
      </section>

      <section className="workflow-grid">
        <article className="panel">
          <div className="section-heading">
            <h2>{t.modelCatalog}</h2>
          </div>
          <div className="model-list">
            {productFireplaces.map((model) => (
              <button
                className={`model-card ${selectedModel.id === model.id ? "is-selected" : ""}`}
                key={model.id}
                type="button"
                onClick={() => selectModel(model)}
              >
                <span className="model-swatch" style={{ "--model-accent": model.accent }} />
                <strong>{model.name[language]}</strong>
              </button>
            ))}
          </div>
        </article>

        <article className="panel panel-large">
          <div className="section-heading">
            <h2>{t.placement}</h2>
            <p>{selectedModel.name[language]}</p>
          </div>
          <ModelPlacement
            ref={placementRef}
            model={selectedModel}
            onLoadError={() => setStatus(t.modelLoadError)}
            onTransformChange={setModelTransform}
            roomUrl={baseRoomUrl}
            transform={modelTransform}
          />
          <div className="slider-grid">
            <label className="field">
              <span>{t.yaw}</span>
              <input
                type="range"
                min="-180"
                max="180"
                value={modelTransform.rotationY}
                onChange={(event) =>
                  setModelTransform({
                    ...modelTransform,
                    rotationY: Number(event.target.value),
                  })
                }
              />
            </label>
            <label className="field">
              <span>{t.pitch}</span>
              <input
                type="range"
                min="-180"
                max="180"
                value={modelTransform.rotationX}
                onChange={(event) =>
                  setModelTransform({
                    ...modelTransform,
                    rotationX: Number(event.target.value),
                  })
                }
              />
            </label>
            <label className="field">
              <span>{t.roll}</span>
              <input
                type="range"
                min="-180"
                max="180"
                value={modelTransform.rotationZ}
                onChange={(event) =>
                  setModelTransform({
                    ...modelTransform,
                    rotationZ: Number(event.target.value),
                  })
                }
              />
            </label>
            <label className="field">
              <span>{t.scale}</span>
              <input
                type="range"
                min="0.35"
                max="2.3"
                step="0.01"
                value={modelTransform.scale}
                onChange={(event) =>
                  setModelTransform({
                    ...modelTransform,
                    scale: Number(event.target.value),
                  })
                }
              />
            </label>
          </div>
          <div className="button-row">
            <button
              type="button"
              onClick={() => setModelTransform(selectedModel.defaultTransform)}
              disabled={isBusy}
            >
              {t.reset}
            </button>
            <button
              type="button"
              className="primary-button"
              onClick={createRender}
              disabled={!baseRoomUrl || isBusy}
            >
              {operation === "render" ? t.loadingRender : t.createRender}
            </button>
          </div>
        </article>
      </section>

      <section className="result-section">
        <article className="panel">
          <div className="section-heading">
            <h2>{t.polishedResult}</h2>
          </div>
          <div className="image-stage is-result">
            {polishedUrl ? (
              <img src={polishedUrl} alt={t.polishedResult} />
            ) : (
              <div className="empty-state">
                <strong>{t.awaitingResult}</strong>
              </div>
            )}
          </div>
          <div className="button-row">
            <button
              type="button"
              className="primary-button"
              onClick={downloadRender}
              disabled={!polishedUrl}
            >
              {t.downloadRender}
            </button>
          </div>
        </article>
      </section>
    </main>
  );
}
