# Plan: Kamin Renderer v2 - Furniture Removal and 3D Fireplace Placement

> Source PRD: `plans/v2-kamin-renderer-prd.md`

## Architectural decisions

Durable decisions that apply across all phases:

- **Routes**: Keep a single-page app route for v2. The workflow is represented as client-side state rather than separate URLs.
- **Backend API**: Keep the backend as the only boundary to OpenAI image editing. Expose separate API intents for furniture removal, AI fireplace rendering, and 3D composite polish.
- **Persistence**: Do not add accounts, database storage, or server-side generation history. Uploaded images, masks, selected models, and generated results live only in the active browser session.
- **Key models**: Use explicit client-side concepts for `RoomImage`, `BaseRoomImage`, `MaskSelection`, `RenderMode`, `FireplaceModel`, `ModelTransform`, `RawComposite`, and `PolishedResult`.
- **3D assets**: Use the downloaded local fireplace `.glb` files as the initial model catalog. The catalog should expose stable model metadata so real production models can replace the current assets later.
- **Internationalization**: Support English and Slovenian through a small translation layer from the start, rather than scattering hard-coded UI copy through workflow components.
- **Testing**: No automated tests are required for this v2 pass. Each phase includes manual acceptance criteria that should be verified before moving on.
- **Third-party libraries**: Use OpenAI image edits on the backend. Use a proven browser 3D renderer for model loading, placement, and snapshot/composite export.

---

## Phase 1: Workflow Shell and Language Toggle

**User stories**: 1, 12, 32, 33, 34, 35, 36, 41, 45

**Goal:** Build the v2 step-based app shell so users can upload a room, move through the major workflow stages, and switch between English and Slovenian.

**Architecture:** Introduce a client-side workflow model that tracks the current room image, accepted base image, selected render mode, active operation, errors, and results. Keep backend behavior unchanged in this phase, using the shell to prepare the app for later vertical slices.

**Tech Stack:** React, Vite, existing Express backend, browser file APIs.

### What to build

Create the end-to-end navigation structure for upload, optional furniture removal, render mode selection, fireplace placement, and result review. The first slice should be demoable without new AI behavior: a user can upload a room image, see the uploaded image in the v2 shell, switch language, choose to skip or enter later workflow stages, and see clear status/error messaging.

### Acceptance criteria

- [ ] A user can upload a room photo and see it as the active room image.
- [ ] The workflow clearly presents the optional furniture-removal step and allows skipping forward.
- [ ] The user can choose between AI image edit mode and 3D model mode, even if later phases still show placeholders.
- [ ] English and Slovenian UI copy are both available through one language switch.
- [ ] Loading, status, and error areas are present and reusable by later phases.
- [ ] Refreshing the browser does not need to preserve uploaded images or workflow progress.

---

## Phase 2: Reusable Mask Editor

**User stories**: 3, 4, 5, 14, 25, 40

**Goal:** Turn the current freehand mask-painting interaction into a reusable editor for both furniture removal and AI fireplace placement.

**Architecture:** Encapsulate brush strokes, brush size, pointer/touch handling, visual overlay, clear behavior, and mask export behind a stable mask-selection interface. The workflow should not need to know how strokes are stored or rendered.

**Tech Stack:** React, SVG/canvas browser APIs, pointer events.

### What to build

Build a reusable mask editor that can appear over any active base image. It should support freehand painting, brush size adjustment, clearing, touch input, and mask export in the shape required by the backend image-edit flow.

### Acceptance criteria

- [ ] A user can paint over an uploaded image with mouse input.
- [ ] A user can paint over an uploaded image with touch input.
- [ ] Brush size can be adjusted before painting.
- [ ] The painted mask can be cleared.
- [ ] The editor can be used in at least two contexts without duplicating painting logic.
- [ ] The exported mask preserves transparent pixels in the painted area for image editing.

---

## Phase 3: Optional Furniture Removal

**User stories**: 2, 3, 6, 7, 8, 9, 10, 11, 31, 42

**Goal:** Add the complete furniture-removal path from marking furniture through AI cleanup and accepting the cleaned room as the new base image.

**Architecture:** Add a backend image-edit operation dedicated to object/furniture removal, with prompt and validation separate from fireplace generation. The frontend sends the current room image plus mask, receives a cleaned image, then keeps both original and cleaned states available for review.

**Tech Stack:** React, Express, multer, OpenAI image edits, browser blob/data URL handling.

### What to build

Let users paint furniture or objects to remove, submit the masked room to the backend, and review the cleaned-room result. The review state should offer accept, try again, edit mask, and skip behavior. Accepting the cleaned image makes it the base image for the rest of the workflow.

### Acceptance criteria

- [ ] A user can skip furniture removal and continue with the original room image.
- [ ] A user can paint furniture, submit removal, and receive a cleaned-room preview.
- [ ] The cleaned-room preview is shown before the user commits to it.
- [ ] A user can try removal again after seeing a result.
- [ ] A user can edit or clear the mask and rerun removal.
- [ ] Accepting the cleaned result updates the active base image for later fireplace placement.
- [ ] Failed removal requests show readable errors and do not lose the uploaded image.

---

## Phase 4: AI Fireplace Mode on Accepted Base Image

**User stories**: 13, 14, 15, 16, 31, 32, 33, 42

**Goal:** Reconnect the existing AI fireplace rendering flow to the new v2 workflow and ensure it works from either the original room or the cleaned room.

**Architecture:** Keep AI fireplace rendering as its own backend operation. The frontend uses the reusable mask editor for fireplace placement and sends the accepted base image, mask, prompt, and optional reference image to the backend.

**Tech Stack:** React, Express, multer, OpenAI image edits, browser clipboard/file APIs.

### What to build

In AI image edit mode, let users mark the target fireplace area, optionally upload or paste a reference fireplace image, generate the fireplace render, and review the result. This should preserve the current v1 behavior while fitting into the new step-based flow.

### Acceptance criteria

- [ ] A user can enter AI image edit mode after uploading a room.
- [ ] A user can enter AI image edit mode after accepting a cleaned-room image.
- [ ] The reusable mask editor is used to mark fireplace placement.
- [ ] A reference fireplace image can be uploaded or pasted.
- [ ] The backend receives the accepted base image rather than always using the original upload.
- [ ] The generated result appears in the result review area.
- [ ] Failed generation requests show readable errors and keep the user in the workflow.

---

## Phase 5: Local 3D Model Catalog

**User stories**: 17, 18, 19, 20, 37, 39, 43

**Goal:** Make the downloaded local fireplace models selectable in the app through a stable catalog interface.

**Architecture:** Move or expose the downloaded local `.glb` assets through the app's static asset pipeline, then define catalog metadata that maps each selectable product to a display name, model asset URL, thumbnail or generated preview, and default placement values. Keep the catalog data separate from the 3D placement UI so models can be replaced later without changing the workflow.

**Tech Stack:** Vite static assets, React, local `.glb` files, generated or captured model thumbnails.

### What to build

Create the first real 3D model selection experience using the downloaded fireplace models. The user should be able to browse named fireplace options, see a visual preview for each model, select one, and carry that selection into the placement step.

### Acceptance criteria

- [ ] The app exposes a local catalog based on the downloaded fireplace models.
- [ ] At least 3 local fireplace models are selectable.
- [ ] Ideally all valid downloaded fireplace models are represented unless a model fails to load or is unsuitable.
- [ ] Each catalog item has a readable English and Slovenian display name.
- [ ] Each catalog item has a thumbnail, generated preview, or clear visual placeholder.
- [ ] Selecting a model updates the workflow state and is visible in the next phase.
- [ ] Missing or failed model assets show a readable error instead of breaking the app.
- [ ] Non-product helper assets are excluded from the fireplace product catalog.

---

## Phase 6: 3D Placement and Raw Composite

**User stories**: 21, 22, 23, 24, 25, 26, 37, 43, 44

**Goal:** Let users place a selected 3D fireplace model over the room image and export a raw composite.

**Architecture:** Build a 3D placement surface that overlays the selected model onto the accepted base image. Store placement as a model transform containing position, rotation, and scale. Expose an export operation that produces a raw composite image suitable for review and AI polish.

**Tech Stack:** React, browser 3D renderer, GLB loader, canvas/snapshot export APIs, pointer/touch events.

### What to build

After selecting a local fireplace model, the user can drag it into position, rotate it, scale it, reset placement, and generate a raw composite preview. The raw composite is shown to the user before any AI polish is requested.

### Acceptance criteria

- [ ] A selected local model loads on top of the accepted base image.
- [ ] A user can drag the model position with mouse input.
- [ ] A user can adjust placement with touch input.
- [ ] A user can rotate the model with controls or a slider.
- [ ] A user can scale the model.
- [ ] A user can reset position, rotation, and scale.
- [ ] The raw composite can be exported from the placement surface.
- [ ] The raw composite is displayed in the result/review area.
- [ ] The model remains visually connected to the room image during placement on desktop and mobile viewports.

---

## Phase 7: AI Polish for 3D Mode

**User stories**: 27, 28, 29, 30, 31, 32, 33, 38, 42, 44

**Goal:** Send the raw 3D composite through AI polish and show raw versus polished output for comparison.

**Architecture:** Add a backend image-edit operation dedicated to polishing the raw 3D composite. The prompt should emphasize preserving the selected fireplace product appearance while improving room integration, lighting, contact shadows, perspective, and seams.

**Tech Stack:** React, Express, multer, OpenAI image edits, browser blob/data URL handling.

### What to build

Add the final 3D mode render step: users generate AI polish from the raw composite, retry polish if needed, and compare the raw composite against the polished result. The UI should make model fidelity visible so users can notice if polish changed the product too much.

### Acceptance criteria

- [ ] A user can submit the raw 3D composite for AI polish.
- [ ] The polished result is shown next to or near the raw composite.
- [ ] The UI clearly labels raw composite and polished result.
- [ ] A user can retry AI polish without redoing placement.
- [ ] AI polish prompts prioritize preserving product appearance.
- [ ] Failed polish requests show readable errors and preserve the raw composite.
- [ ] The user can continue comparing raw and polished outputs after generation completes.

---

## Phase 8: Final QA and Production Readiness Pass

**User stories**: All, especially 25, 32, 33, 34, 35, 36

**Goal:** Verify that the full v2 workflow is coherent, responsive, bilingual, and ready for the next implementation phase or stakeholder demo.

**Architecture:** Keep this as a stabilization pass across the completed vertical slices. Avoid adding new scope unless it fixes a blocker discovered during manual QA.

**Tech Stack:** React, Vite build, Express runtime, OpenAI image edits, browser manual QA.

### What to build

Run through every supported path and tighten copy, layout, errors, loading states, mobile behavior, and model asset handling. Confirm the app remains simple and guided despite the added branching workflows.

### Acceptance criteria

- [ ] Upload plus skip furniture removal works end to end.
- [ ] Furniture removal plus accept cleaned room works end to end.
- [ ] Furniture removal try-again behavior works end to end.
- [ ] AI fireplace mode works from the original room image.
- [ ] AI fireplace mode works from the cleaned-room image.
- [ ] 3D model selection, placement, raw composite, and polish work end to end.
- [ ] Desktop layout has no broken or overlapping controls.
- [ ] Mobile/touch layout supports mask painting and 3D placement.
- [ ] English and Slovenian copy are complete for all new workflow states.
- [ ] Missing API key, failed AI response, missing mask, unsupported upload, and failed model load are handled with readable errors.
- [ ] Local model assets are suitable for repository/deployment size, or oversized assets are called out before release.
