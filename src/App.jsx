import { useEffect, useMemo, useRef, useState } from "react";
import MaskEditor from "./components/MaskEditor";
import ModelPlacement from "./components/ModelPlacement";
import { productFireplaces } from "./domain/fireplaceCatalog";
import {
  DEFAULT_BRUSH_SIZE,
  buildEditAssets,
  imageUrlToBlob,
} from "./domain/imageEditing";
import { translations } from "./domain/translations";

const FIREPLACE_PROMPT = "Place a cozy fireplace in the marked area.";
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
  const [language, setLanguage] = useState("en");
  const t = translations[language];
  const [roomUrl, setRoomUrl] = useState("");
  const [baseRoomUrl, setBaseRoomUrl] = useState("");
  const [removalStrokes, setRemovalStrokes] = useState([]);
  const [fireplaceStrokes, setFireplaceStrokes] = useState([]);
  const [brushSize, setBrushSize] = useState(DEFAULT_BRUSH_SIZE);
  const [removalPreviewUrl, setRemovalPreviewUrl] = useState("");
  const [renderMode, setRenderMode] = useState("");
  const [status, setStatus] = useState(t.awaitingUpload);
  const [operation, setOperation] = useState("");
  const [referenceFile, setReferenceFile] = useState(null);
  const [referenceUrl, setReferenceUrl] = useState("");
  const [fireplaceResultUrl, setFireplaceResultUrl] = useState("");
  const [selectedModelId, setSelectedModelId] = useState(DEFAULT_MODEL.id);
  const [modelTransform, setModelTransform] = useState(DEFAULT_MODEL.defaultTransform);
  const [rawCompositeUrl, setRawCompositeUrl] = useState("");
  const [rawCompositeBlob, setRawCompositeBlob] = useState(null);
  const [polishedUrl, setPolishedUrl] = useState("");
  const placementRef = useRef(null);
  const roomObjectUrlRef = useRef("");
  const cleanedObjectUrlRef = useRef("");
  const referenceObjectUrlRef = useRef("");
  const rawObjectUrlRef = useRef("");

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
      if (referenceObjectUrlRef.current) {
        URL.revokeObjectURL(referenceObjectUrlRef.current);
      }
      if (cleanedObjectUrlRef.current) {
        URL.revokeObjectURL(cleanedObjectUrlRef.current);
      }
      if (rawObjectUrlRef.current) {
        URL.revokeObjectURL(rawObjectUrlRef.current);
      }
    },
    [],
  );

  const resetGeneratedResults = () => {
    setFireplaceResultUrl("");
    setRawCompositeBlob(null);
    setPolishedUrl("");
    if (rawObjectUrlRef.current) {
      URL.revokeObjectURL(rawObjectUrlRef.current);
      rawObjectUrlRef.current = "";
    }
    setRawCompositeUrl("");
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
    setFireplaceStrokes([]);
    setRemovalPreviewUrl("");
    setRenderMode("");
    resetGeneratedResults();
    setStatus(t.roomReady);
  };

  const clearReference = () => {
    setReferenceFile(null);
    if (referenceObjectUrlRef.current) {
      URL.revokeObjectURL(referenceObjectUrlRef.current);
      referenceObjectUrlRef.current = "";
    }
    setReferenceUrl("");
  };

  const setReferenceImage = (file) => {
    clearReference();
    const objectUrl = URL.createObjectURL(file);
    referenceObjectUrlRef.current = objectUrl;
    setReferenceFile(file);
    setReferenceUrl(objectUrl);
  };

  const handleReferenceUpload = (event) => {
    const file = event.target.files?.[0];
    if (file && isSupportedImage(file)) {
      setReferenceImage(file);
    }
  };

  const handleReferencePaste = (event) => {
    const item = Array.from(event.clipboardData?.items ?? []).find((entry) =>
      entry.type.startsWith("image/"),
    );

    if (!item) {
      return;
    }

    event.preventDefault();
    const file = item.getAsFile();
    if (file) {
      setReferenceImage(file);
    }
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
    setFireplaceStrokes([]);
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
    setFireplaceStrokes([]);
    resetGeneratedResults();
    setStatus(t.cleanedAccepted);
  };

  const downloadCleanedRoom = () => {
    if (!removalPreviewUrl) {
      return;
    }

    downloadImageUrl(removalPreviewUrl, "cleaned-room.png");
  };

  const selectRenderMode = (mode) => {
    setRenderMode(mode);
    resetGeneratedResults();
    setStatus(t.modeSelected);
  };

  const generateFireplace = async () => {
    if (!baseRoomUrl) {
      setStatus(t.uploadFirst);
      return;
    }

    if (!fireplaceStrokes.length) {
      setStatus(t.maskRequired);
      return;
    }

    try {
      setOperation("fireplace");
      setStatus(t.loadingFireplace);
      const { roomImageBlob, maskImageBlob, maskHasTransparency } = await buildEditAssets(
        baseRoomUrl,
        fireplaceStrokes,
      );

      if (!maskHasTransparency) {
        throw new Error(t.maskRequired);
      }

      const formData = new FormData();
      formData.append("roomImage", roomImageBlob, "room.png");
      formData.append("maskImage", maskImageBlob, "mask.png");
      formData.append("fireplacePrompt", FIREPLACE_PROMPT);

      if (referenceFile) {
        formData.append("fireplaceReferenceImage", referenceFile);
      }

      const imageUrl = await fetchImageEdit("/api/render-fireplace", formData);
      setFireplaceResultUrl(imageUrl);
      setStatus(t.fireplaceReady);
    } catch (error) {
      setStatus(error.message);
    } finally {
      setOperation("");
    }
  };

  const selectModel = (model) => {
    setSelectedModelId(model.id);
    setModelTransform(model.defaultTransform);
    resetGeneratedResults();
  };

  const exportRawComposite = async () => {
    if (!selectedModel) {
      setStatus(t.modelRequired);
      return;
    }

    try {
      const blob = await placementRef.current.exportComposite();
      if (rawObjectUrlRef.current) {
        URL.revokeObjectURL(rawObjectUrlRef.current);
      }

      const objectUrl = URL.createObjectURL(blob);
      rawObjectUrlRef.current = objectUrl;
      setRawCompositeBlob(blob);
      setRawCompositeUrl(objectUrl);
      setPolishedUrl("");
      setStatus(t.compositeReady);
    } catch (error) {
      setStatus(error.message);
    }
  };

  const polishComposite = async () => {
    if (!rawCompositeBlob) {
      setStatus(t.compositeReady);
      return;
    }

    try {
      setOperation("polish");
      setStatus(t.loadingPolish);
      const baseImageBlob = await imageUrlToBlob(baseRoomUrl);
      const formData = new FormData();
      formData.append("roomImage", baseImageBlob, "room.png");
      formData.append("compositeImage", rawCompositeBlob, "raw-composite.png");
      formData.append("modelName", selectedModel.name.en);
      const imageUrl = await fetchImageEdit("/api/polish-3d-composite", formData);
      setPolishedUrl(imageUrl);
      setStatus(t.polishReady);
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
          <p className="eyebrow">{t.appName}</p>
          <h1>{t.headline}</h1>
          <p className="hero-text">{t.intro}</p>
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
              className={isCleanedRoomActive ? "confirmed-button" : ""}
              onClick={acceptCleanedRoom}
              disabled={!removalPreviewUrl || isBusy}
            >
              {isCleanedRoomActive ? t.usingCleaned : t.acceptCleaned}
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

      <section className="mode-band">
        <div className="section-heading">
          <h2>{t.renderMode}</h2>
        </div>
        <div className="mode-grid">
          <button
            className={`mode-card ${renderMode === "ai" ? "is-selected" : ""}`}
            type="button"
            onClick={() => selectRenderMode("ai")}
            disabled={!baseRoomUrl || isBusy}
          >
            <strong>{t.aiMode}</strong>
            <span>{t.aiModeCopy}</span>
          </button>
          <button
            className={`mode-card ${renderMode === "3d" ? "is-selected" : ""}`}
            type="button"
            onClick={() => selectRenderMode("3d")}
            disabled={!baseRoomUrl || isBusy}
          >
            <strong>{t.modelMode}</strong>
            <span>{t.modelModeCopy}</span>
          </button>
        </div>
      </section>

      {renderMode === "ai" ? (
        <section className="workflow-grid">
          <article className="panel panel-large">
            <div className="section-heading">
              <h2>{t.fireplacePlacement}</h2>
              <p>{t.aiModeCopy}</p>
            </div>
            <MaskEditor
              brushSize={brushSize}
              disabled={isBusy}
              emptyLabel={t.awaitingUpload}
              imageAlt={t.baseImage}
              imageUrl={baseRoomUrl}
              onStrokesChange={setFireplaceStrokes}
              strokes={fireplaceStrokes}
            />
            <div className="button-row">
              <button
                type="button"
                className="primary-button"
                onClick={generateFireplace}
                disabled={!baseRoomUrl || isBusy || !fireplaceStrokes.length}
              >
                {operation === "fireplace" ? t.loadingFireplace : t.generateFireplace}
              </button>
              <button
                type="button"
                onClick={() => setFireplaceStrokes([])}
                disabled={!fireplaceStrokes.length || isBusy}
              >
                {t.clearMask}
              </button>
            </div>
          </article>

          <article className="panel">
            <div className="section-heading">
              <h2>{t.referenceImage}</h2>
            </div>
            <label className="field">
              <input
                className="file-input"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleReferenceUpload}
              />
            </label>
            <div className="paste-panel" onPaste={handleReferencePaste} tabIndex={0}>
              <strong>{t.pasteReference}</strong>
              <span>{t.pasteReferenceHint}</span>
            </div>
            {referenceUrl ? (
              <>
                <div className="reference-image-shell">
                  <img src={referenceUrl} alt={t.referenceImage} />
                </div>
                <button type="button" onClick={clearReference} disabled={isBusy}>
                  {t.removeReference}
                </button>
              </>
            ) : null}
          </article>
        </section>
      ) : null}

      {renderMode === "3d" ? (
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
              <button type="button" className="primary-button" onClick={exportRawComposite}>
                {t.exportComposite}
              </button>
              <button
                type="button"
                onClick={polishComposite}
                disabled={!rawCompositeBlob || isBusy}
              >
                {operation === "polish" ? t.loadingPolish : t.polishComposite}
              </button>
            </div>
          </article>
        </section>
      ) : null}

      <section className="results-grid">
        <article className="panel">
          <div className="section-heading">
            <h2>{renderMode === "3d" ? t.rawComposite : t.result}</h2>
          </div>
          <div className="image-stage is-result">
            {renderMode === "3d" && rawCompositeUrl ? (
              <img src={rawCompositeUrl} alt={t.rawComposite} />
            ) : fireplaceResultUrl ? (
              <img src={fireplaceResultUrl} alt={t.result} />
            ) : (
              <div className="empty-state">
                <strong>{t.awaitingResult}</strong>
              </div>
            )}
          </div>
        </article>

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
        </article>
      </section>
    </main>
  );
}
