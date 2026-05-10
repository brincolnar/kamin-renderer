import { useEffect, useMemo, useRef, useState } from "react";
import ImagePlacement from "./components/ImagePlacement";
import MaskEditor from "./components/MaskEditor";
import peciKeramikaLogoUrl from "./assets/peci-keramika-logo.svg";
import {
  buildFeasibilityWarnings,
  filterFireplaces,
  fireplaceInserts,
  formatPriceRange,
  glazingTypes,
  powerRanges,
} from "./domain/fireplaceCatalog";
import {
  DEFAULT_BRUSH_SIZE,
  buildEditAssets,
  imageUrlToBlob,
} from "./domain/imageEditing";
import { translations } from "./domain/translations";

const DEFAULT_INTAKE = {
  hasChimney: "unknown",
  hasRecuperation: "unknown",
  heatingIntent: "ambient",
  roomSize: "",
  style: "modern",
};

const DEFAULT_OPTIONS = {
  accessoryIntent: "standard",
  colorFamily: "topli nevtralni toni",
  finish: "keramika",
};

const DEFAULT_FILTERS = {
  glazingType: "all",
  powerRange: "all",
  query: "",
};

const DEFAULT_CONTACT = {
  email: "",
  location: "",
  name: "",
  phone: "",
  preferredContact: "phone",
};

const DEFAULT_PLACEMENT = {
  scale: 0.28,
  x: 0.5,
  y: 0.62,
};

const isSupportedImage = (file) =>
  ["image/jpeg", "image/png", "image/webp"].includes(file.type);

const fetchJson = async (url, options) => {
  const response = await fetch(url, options);
  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.error ?? "Request failed.");
  }

  return payload;
};

const downloadImageUrl = (imageUrl, filename) => {
  const link = document.createElement("a");
  link.href = imageUrl;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
};

const fieldValue = (event) => event.target.value;

const ProductCard = ({ language, product, selected, t, onSelect }) => (
  <button
    className={`product-card ${selected ? "is-selected" : ""}`}
    type="button"
    onClick={() => onSelect(product)}
  >
    <img src={product.imagePath} alt={product.name} loading="lazy" />
    <span className="product-card-copy">
      <strong>{product.name}</strong>
      <span>{product.glazingType}</span>
      <span>
        {product.powerKw ? `${product.powerKw} kW` : t.power}: {product.openingSize ?? "-"}
      </span>
      <span>{formatPriceRange(product)}</span>
    </span>
    <span className="select-mark">{selected ? t.selectedProduct : t.select}</span>
  </button>
);

const DetailRow = ({ label, value }) => (
  <div className="detail-row">
    <dt>{label}</dt>
    <dd>{value || "Za svetovanje"}</dd>
  </div>
);

const SummaryBrief = ({
  contact,
  intake,
  notes,
  options,
  product,
  renderUrl,
  t,
  warnings,
}) => (
  <article className="panel brief-panel" id="consultation-brief">
    <div className="section-heading">
      <p className="eyebrow">{t.brief}</p>
      <h2>{product?.name ?? t.selectedProduct}</h2>
      <p>{t.conceptDisclaimer}</p>
    </div>

    <div className="brief-grid">
      <div>
        <h3>{t.selectedProduct}</h3>
        {product ? (
          <dl className="detail-list">
            <DetailRow label={t.glazing} value={product.glazingType} />
            <DetailRow label={t.power} value={product.powerKw ? `${product.powerKw} kW` : ""} />
            <DetailRow label={t.opening} value={product.openingSize} />
            <DetailRow label={t.chimney} value={product.chimney} />
            <DetailRow label={t.airIntake} value={product.airIntake} />
            <DetailRow label={t.priceRange} value={formatPriceRange(product)} />
          </dl>
        ) : null}
      </div>

      <div>
        <h3>{t.configure}</h3>
        <dl className="detail-list">
          <DetailRow label={t.roomSize} value={intake.roomSize ? `${intake.roomSize} m2` : ""} />
          <DetailRow label={t.hasChimney} value={intake.hasChimney} />
          <DetailRow label={t.hasRecuperation} value={intake.hasRecuperation} />
          <DetailRow label={t.heatingIntent} value={intake.heatingIntent} />
          <DetailRow label={t.style} value={intake.style} />
          <DetailRow label={t.finish} value={options.finish} />
          <DetailRow label={t.colorFamily} value={options.colorFamily} />
          <DetailRow label={t.accessories} value={options.accessoryIntent} />
        </dl>
      </div>
    </div>

    {renderUrl ? (
      <figure className="brief-render">
        <img src={renderUrl} alt={t.brief} />
      </figure>
    ) : null}

    <div className="brief-grid">
      <div>
        <h3>{t.feasibility}</h3>
        <ul className="warning-list">
          {warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      </div>
      <div>
        <h3>{t.contact}</h3>
        <dl className="detail-list">
          <DetailRow label={t.name} value={contact.name} />
          <DetailRow label={t.email} value={contact.email} />
          <DetailRow label={t.phone} value={contact.phone} />
          <DetailRow label={t.location} value={contact.location} />
          <DetailRow label={t.preferredContact} value={contact.preferredContact} />
          <DetailRow label={t.notes} value={notes} />
        </dl>
      </div>
    </div>
  </article>
);

export default function App() {
  const [language, setLanguage] = useState("sl");
  const t = translations[language];
  const [intake, setIntake] = useState(DEFAULT_INTAKE);
  const [options, setOptions] = useState(DEFAULT_OPTIONS);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [selectedProductId, setSelectedProductId] = useState(fireplaceInserts[0]?.id ?? "");
  const [roomUrl, setRoomUrl] = useState("");
  const [baseRoomUrl, setBaseRoomUrl] = useState("");
  const [removalPreviewUrl, setRemovalPreviewUrl] = useState("");
  const [removalStrokes, setRemovalStrokes] = useState([]);
  const [placementTransform, setPlacementTransform] = useState(DEFAULT_PLACEMENT);
  const [brushSize, setBrushSize] = useState(DEFAULT_BRUSH_SIZE);
  const [renderUrl, setRenderUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [contact, setContact] = useState(DEFAULT_CONTACT);
  const [status, setStatus] = useState(t.awaitingUpload);
  const [operation, setOperation] = useState("");
  const placementRef = useRef(null);
  const roomObjectUrlRef = useRef("");
  const cleanedObjectUrlRef = useRef("");

  const selectedProduct = useMemo(
    () => fireplaceInserts.find((product) => product.id === selectedProductId) ?? fireplaceInserts[0],
    [selectedProductId],
  );
  const filteredProducts = useMemo(
    () => filterFireplaces(fireplaceInserts, filters),
    [filters],
  );
  const warnings = useMemo(
    () => buildFeasibilityWarnings({ intake, product: selectedProduct }),
    [intake, selectedProduct],
  );
  const isBusy = Boolean(operation);

  useEffect(() => {
    setStatus((currentStatus) =>
      Object.values(translations).some((copy) => copy.awaitingUpload === currentStatus)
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

  const updateIntake = (key) => (event) => {
    setIntake({ ...intake, [key]: fieldValue(event) });
  };

  const updateOptions = (key) => (event) => {
    setOptions({ ...options, [key]: fieldValue(event) });
  };

  const updateFilters = (key) => (event) => {
    setFilters({ ...filters, [key]: fieldValue(event) });
  };

  const updateContact = (key) => (event) => {
    setContact({ ...contact, [key]: fieldValue(event) });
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
    setRemovalPreviewUrl("");
    setRemovalStrokes([]);
    setPlacementTransform(DEFAULT_PLACEMENT);
    setRenderUrl("");
    setStatus(t.roomReady);
  };

  const removeFurniture = async () => {
    if (!roomUrl) {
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
      const payload = await fetchJson("/api/remove-furniture", {
        body: formData,
        method: "POST",
      });
      setRemovalPreviewUrl(payload.imageUrl);
      setBaseRoomUrl(payload.imageUrl);
      setPlacementTransform(DEFAULT_PLACEMENT);
      setStatus(t.roomReady);
    } catch (error) {
      setStatus(error.message);
    } finally {
      setOperation("");
    }
  };

  const skipRemoval = () => {
    setBaseRoomUrl(roomUrl);
    setRemovalPreviewUrl("");
    setStatus(t.roomReady);
  };

  const createConceptRender = async () => {
    if (!selectedProduct) {
      setStatus(t.productRequired);
      return;
    }

    if (!baseRoomUrl) {
      setStatus(t.uploadFirst);
      return;
    }

    try {
      setOperation("render");
      setStatus(t.loadingRender);
      const { compositeImageBlob, maskImageBlob, roomImageBlob } =
        await placementRef.current.exportEditAssets();
      const referenceBlob = await imageUrlToBlob(selectedProduct.imagePath);
      const formData = new FormData();
      formData.append("roomImage", roomImageBlob, "room.png");
      formData.append("maskImage", maskImageBlob, "mask.png");
      formData.append("fireplaceReferenceImage", referenceBlob, `${selectedProduct.id}.png`);
      formData.append("placementCompositeImage", compositeImageBlob, `${selectedProduct.id}-placement.png`);
      formData.append("productName", selectedProduct.name);
      formData.append(
        "fireplacePrompt",
        [
          `Create a photorealistic concept render for ${selectedProduct.name}.`,
          `Use ${selectedProduct.glazingType} and preserve the catalog reference design.`,
          `Style direction: ${intake.style}. Finish: ${options.finish}. Color family: ${options.colorFamily}.`,
          "Treat this as a customer consultation visualization, not a final technical plan.",
        ].join(" "),
      );
      const payload = await fetchJson("/api/render-fireplace", {
        body: formData,
        method: "POST",
      });
      setRenderUrl(payload.imageUrl);
      setStatus(t.renderReady);
    } catch (error) {
      setStatus(error.message);
    } finally {
      setOperation("");
    }
  };

  const submitLead = async () => {
    try {
      setOperation("lead");
      const payload = await fetchJson("/api/leads", {
        body: JSON.stringify({
          brief: {
            contact,
            intake,
            notes,
            options,
            product: selectedProduct,
            warnings,
          },
          renderDataUrl: renderUrl,
        }),
        headers: { "content-type": "application/json" },
        method: "POST",
      });
      setStatus(`${t.submitReady} ID: ${payload.leadId}`);
    } catch (error) {
      setStatus(error.message);
    } finally {
      setOperation("");
    }
  };

  return (
    <main className="page-shell">
      <section className="top-band no-print">
        <div className="hero-copy">
          <img className="brand-logo" src={peciKeramikaLogoUrl} alt={t.brandName} />
          <p className="eyebrow">120 let tradicije · vse pod eno streho</p>
          <h1>{t.headline}</h1>
          <p className="hero-text">{t.intro}</p>
        </div>

        <div className="control-panel">
          <label className="field">
            <span>{t.language}</span>
            <select value={language} onChange={(event) => setLanguage(event.target.value)}>
              <option value="sl">{t.slovenian}</option>
              <option value="en">{t.english}</option>
            </select>
          </label>
          <p className="status-text" aria-live="polite">
            {status}
          </p>
        </div>
      </section>

      <section className="workflow-grid no-print">
        <article className="panel">
          <div className="section-heading">
            <p className="eyebrow">1</p>
            <h2>{t.configure}</h2>
            <p>{t.conceptDisclaimer}</p>
          </div>

          <div className="form-grid">
            <label className="field">
              <span>{t.roomSize}</span>
              <input
                min="0"
                placeholder="m2"
                type="number"
                value={intake.roomSize}
                onChange={updateIntake("roomSize")}
              />
            </label>
            <label className="field">
              <span>{t.hasChimney}</span>
              <select value={intake.hasChimney} onChange={updateIntake("hasChimney")}>
                <option value="yes">Da</option>
                <option value="no">Ne</option>
                <option value="unknown">Ne vem</option>
              </select>
            </label>
            <label className="field">
              <span>{t.hasRecuperation}</span>
              <select value={intake.hasRecuperation} onChange={updateIntake("hasRecuperation")}>
                <option value="no">Ne</option>
                <option value="yes">Da</option>
                <option value="unknown">Ne vem</option>
              </select>
            </label>
            <label className="field">
              <span>{t.heatingIntent}</span>
              <select value={intake.heatingIntent} onChange={updateIntake("heatingIntent")}>
                <option value="ambient">Vzdušje in dogrevanje</option>
                <option value="primary">Glavno ogrevanje</option>
                <option value="storage">Akumulacija toplote</option>
              </select>
            </label>
            <label className="field">
              <span>{t.style}</span>
              <select value={intake.style} onChange={updateIntake("style")}>
                <option value="modern">Moderen</option>
                <option value="classic">Klasicen</option>
                <option value="rustic">Rustikalen</option>
                <option value="minimal">Minimalen</option>
              </select>
            </label>
            <label className="field">
              <span>{t.finish}</span>
              <select value={options.finish} onChange={updateOptions("finish")}>
                <option value="keramika">Keramika / pecnice</option>
                <option value="omet">Cist omet</option>
                <option value="kamen">Kamen</option>
                <option value="kombinirano">Kombinirano</option>
              </select>
            </label>
            <label className="field">
              <span>{t.colorFamily}</span>
              <select value={options.colorFamily} onChange={updateOptions("colorFamily")}>
                <option value="topli nevtralni toni">Topli nevtralni toni</option>
                <option value="bela in svetla keramika">Bela in svetla keramika</option>
                <option value="temno siva ali crna">Temno siva ali crna</option>
                <option value="rdeci poudarki">Rdeci poudarki</option>
              </select>
            </label>
            <label className="field">
              <span>{t.accessories}</span>
              <select value={options.accessoryIntent} onChange={updateOptions("accessoryIntent")}>
                <option value="standard">Standardna izvedba</option>
                <option value="dvižno odpiranje">Dvižno odpiranje</option>
                <option value="toplovodni sistem">Toplovodni sistem</option>
                <option value="crni samot">Crni samot</option>
              </select>
            </label>
          </div>
        </article>

        <article className="panel">
          <div className="section-heading">
            <p className="eyebrow">2</p>
            <h2>{t.fireplaceCatalog}</h2>
          </div>

          <div className="form-grid">
            <label className="field">
              <span>{t.glazing}</span>
              <select value={filters.glazingType} onChange={updateFilters("glazingType")}>
                <option value="all">{t.allGlazing}</option>
                {glazingTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>{t.power}</span>
              <select value={filters.powerRange} onChange={updateFilters("powerRange")}>
                {powerRanges.map((range) => (
                  <option key={range.id} value={range.id}>
                    {range.label[language]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field span-2">
              <span>{t.query}</span>
              <input value={filters.query} onChange={updateFilters("query")} />
            </label>
          </div>

          <div className="product-list">
            {filteredProducts.length ? (
              filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  language={language}
                  product={product}
                  selected={selectedProduct?.id === product.id}
                  t={t}
                  onSelect={(nextProduct) => {
                    setSelectedProductId(nextProduct.id);
                    setPlacementTransform(DEFAULT_PLACEMENT);
                    setRenderUrl("");
                  }}
                />
              ))
            ) : (
              <p className="empty-copy">{t.noProducts}</p>
            )}
          </div>
        </article>
      </section>

      <section className="workflow-grid no-print">
        <article className="panel">
          <div className="section-heading">
            <p className="eyebrow">3</p>
            <h2>{t.editPhoto}</h2>
            <p>{t.removeFurniture}</p>
          </div>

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

          <MaskEditor
            brushSize={brushSize}
            disabled={isBusy}
            emptyLabel={t.awaitingUpload}
            imageAlt={t.uploadRoom}
            imageUrl={roomUrl}
            onStrokesChange={setRemovalStrokes}
            strokes={removalStrokes}
          />

          <div className="button-row">
            <button type="button" onClick={skipRemoval} disabled={!roomUrl || isBusy}>
              {t.skipRemoval}
            </button>
            <button
              className="primary-button"
              type="button"
              onClick={removeFurniture}
              disabled={!roomUrl || !removalStrokes.length || isBusy}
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

        <article className="panel">
          <div className="section-heading">
            <p className="eyebrow">4</p>
            <h2>{t.createRender}</h2>
            <p>{selectedProduct?.name}</p>
          </div>

          <div className="reference-strip">
            {selectedProduct ? <img src={selectedProduct.imagePath} alt={selectedProduct.name} /> : null}
            <div>
              <strong>{formatPriceRange(selectedProduct)}</strong>
              <p>{t.conceptDisclaimer}</p>
            </div>
          </div>

          <ImagePlacement
            ref={placementRef}
            disabled={isBusy}
            emptyLabel={t.awaitingUpload}
            product={selectedProduct}
            imageUrl={baseRoomUrl}
            roomUrl={baseRoomUrl}
            transform={placementTransform}
            onTransformChange={setPlacementTransform}
          />

          <p className="helper-text">{t.dragPlacement}</p>

          <label className="field">
            <span>{t.scale}</span>
            <input
              type="range"
              min="0.12"
              max="0.62"
              step="0.01"
              value={placementTransform.scale}
              onChange={(event) =>
                setPlacementTransform({
                  ...placementTransform,
                  scale: Number(event.target.value),
                })
              }
            />
          </label>

          <div className="button-row">
            <button
              className="primary-button"
              type="button"
              onClick={createConceptRender}
              disabled={!baseRoomUrl || isBusy}
            >
              {operation === "render" ? t.loadingRender : t.createRender}
            </button>
            <button
              type="button"
              onClick={() => setPlacementTransform(DEFAULT_PLACEMENT)}
              disabled={isBusy}
            >
              {t.resetPlacement}
            </button>
          </div>
        </article>
      </section>

      <section className="workflow-grid no-print">
        <article className="panel">
          <div className="section-heading">
            <p className="eyebrow">5</p>
            <h2>{t.awaitingResult}</h2>
          </div>
          <div className="image-stage is-result">
            {renderUrl ? (
              <img src={renderUrl} alt={t.awaitingResult} />
            ) : (
              <div className="empty-state">
                <strong>{t.awaitingResult}</strong>
              </div>
            )}
          </div>
          <div className="button-row">
            <button type="button" onClick={() => window.print()}>
              {t.generateBrief}
            </button>
            <button
              type="button"
              onClick={() => downloadImageUrl(renderUrl, "peci-keramika-koncept.png")}
              disabled={!renderUrl}
            >
              {t.downloadRender}
            </button>
          </div>
        </article>

        <article className="panel">
          <div className="section-heading">
            <p className="eyebrow">6</p>
            <h2>{t.contact}</h2>
          </div>
          <div className="form-grid">
            <label className="field">
              <span>{t.name}</span>
              <input value={contact.name} onChange={updateContact("name")} />
            </label>
            <label className="field">
              <span>{t.email}</span>
              <input type="email" value={contact.email} onChange={updateContact("email")} />
            </label>
            <label className="field">
              <span>{t.phone}</span>
              <input value={contact.phone} onChange={updateContact("phone")} />
            </label>
            <label className="field">
              <span>{t.location}</span>
              <input value={contact.location} onChange={updateContact("location")} />
            </label>
            <label className="field span-2">
              <span>{t.notes}</span>
              <textarea value={notes} onChange={(event) => setNotes(event.target.value)} />
            </label>
          </div>
          <button
            className="primary-button"
            type="button"
            onClick={submitLead}
            disabled={!selectedProduct || !renderUrl || isBusy}
          >
            {t.sendLead}
          </button>
        </article>
      </section>

      <SummaryBrief
        contact={contact}
        intake={intake}
        notes={notes}
        options={options}
        product={selectedProduct}
        renderUrl={renderUrl}
        t={t}
        warnings={warnings}
      />
    </main>
  );
}
