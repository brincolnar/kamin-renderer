# PRD: Kamin Renderer v2 - Furniture Removal and 3D Fireplace Placement

## Problem Statement

Users currently can upload a room photo, mark where they want a fireplace, and generate an AI-edited result. This works for simple fireplace visualization, but it does not support two important real-world cases:

- The room photo may contain furniture or objects in the desired fireplace location.
- The user may want more direct control over an exact fireplace product, including placement, rotation, and scale, instead of relying entirely on AI generation.

As a result, users cannot easily prepare the room before placing a fireplace, and they cannot confidently preview a specific product model in the room. Kamin Renderer v2 should make the workflow more flexible by adding an optional furniture-removal step, preserving the existing AI image edit workflow, and introducing a 3D model placement workflow with final AI polish.

## Solution

Kamin Renderer v2 will guide users through a multi-step visualization workflow:

1. Upload a room image.
2. Optionally mark furniture or other objects to remove using a freehand brush.
3. Show an intermediary cleaned-room result after AI furniture removal.
4. Let the user accept the cleaned image, edit the mask, try removal again, or skip furniture removal entirely.
5. Let the user choose between two fireplace placement modes:
   - AI image edit mode, which works like the current app: the user marks the target fireplace area and optionally provides a reference fireplace image.
   - 3D model mode, where the user selects a local fireplace model, places it on the room image, adjusts position, rotation, and scale, then generates an AI-polished final result.
6. In 3D mode, show both the raw 3D composite and the AI-polished version so the user can compare model fidelity against visual realism.
7. Support both English and Slovenian UI text.

The v2 goal is to keep the current quick AI workflow while adding a more controlled product-preview workflow for fireplace models.

## User Stories

1. As a homeowner, I want to upload a photo of my room, so that I can preview a fireplace in my actual space.
2. As a homeowner, I want to skip furniture removal, so that I can move quickly when my room image is already suitable.
3. As a homeowner, I want to mark furniture with a freehand brush, so that I can tell the app what should be removed before placing a fireplace.
4. As a homeowner, I want to adjust brush size while marking furniture, so that I can remove both small and large objects accurately.
5. As a homeowner, I want to clear my furniture-removal mask, so that I can restart the selection if I mark the wrong area.
6. As a homeowner, I want to generate a cleaned-room preview, so that I can see whether furniture removal worked before continuing.
7. As a homeowner, I want to compare the original room with the cleaned-room result, so that I can judge whether the AI changed the room acceptably.
8. As a homeowner, I want to try furniture removal again, so that I can improve the cleaned-room result if the first attempt is poor.
9. As a homeowner, I want to edit the furniture-removal mask after seeing the result, so that I can refine the removed area without starting over from upload.
10. As a homeowner, I want to accept the cleaned-room image, so that the rest of the fireplace workflow uses the edited room as the base.
11. As a homeowner, I want the cleaned-room image to replace the original image for later steps, so that fireplace placement happens in the corrected space.
12. As a homeowner, I want to choose between AI fireplace generation and 3D fireplace placement, so that I can use the workflow that best matches my goal.
13. As a homeowner, I want the existing AI edit workflow to remain available, so that I can quickly generate a realistic fireplace without manually positioning a 3D model.
14. As a homeowner, I want to paint the fireplace target area in AI edit mode, so that I can control where the generated fireplace appears.
15. As a homeowner, I want to upload or paste a reference fireplace image in AI edit mode, so that the generated fireplace can follow a preferred style.
16. As a homeowner, I want AI edit mode to use the cleaned-room image when furniture removal was accepted, so that removed furniture does not reappear in the final result.
17. As a homeowner, I want to select from several local 3D fireplace models, so that I can preview specific fireplace designs.
18. As a homeowner, I want each 3D model to have a clear name, so that I can distinguish between fireplace options.
19. As a homeowner, I want each 3D model to have a thumbnail or preview, so that I can choose visually instead of from text alone.
20. As a homeowner, I want initial test models to be included locally, so that v2 can be developed and tested before real product models are available.
21. As a homeowner, I want to drag the 3D fireplace around the room image, so that I can place it exactly where I want.
22. As a homeowner, I want to rotate the 3D fireplace with left/right controls or a slider, so that I can align it with the room perspective.
23. As a homeowner, I want to scale the 3D fireplace, so that I can match the apparent size of the room.
24. As a homeowner, I want to reset 3D placement, so that I can return to a clean starting position.
25. As a homeowner using a phone or tablet, I want touch controls for painting and 3D placement, so that I can use the app without a mouse.
26. As a homeowner, I want to see the raw 3D composite before AI polish, so that I can verify placement and product appearance.
27. As a homeowner, I want the app to polish the 3D composite with AI, so that the fireplace looks more integrated with the room lighting, shadows, and perspective.
28. As a homeowner, I want AI polish to preserve the product appearance, so that the result still represents the selected fireplace model.
29. As a homeowner, I want to compare the raw 3D composite with the AI-polished image, so that I can choose whether realism or exact model fidelity is more useful.
30. As a homeowner, I want to retry AI polish, so that I can get a better integrated result if the first output is not acceptable.
31. As a homeowner, I want the app to avoid changing unrelated parts of the room, so that the generated image remains trustworthy.
32. As a homeowner, I want clear progress and loading states, so that I know when furniture removal, fireplace rendering, or polish is running.
33. As a homeowner, I want readable errors when generation fails, so that I know whether to retry, change the mask, or check configuration.
34. As a homeowner, I want the interface in Slovenian, so that I can use the app comfortably in the local market.
35. As a homeowner, I want the interface in English, so that non-Slovenian users can also use the app.
36. As a homeowner, I want to switch language without changing the generated image workflow, so that the app can support different users cleanly.
37. As a fireplace seller, I want customers to preview named fireplace models, so that the visualization can support product discussion and sales.
38. As a fireplace seller, I want the polished image to preserve the chosen model, so that the preview does not misrepresent the product.
39. As a fireplace seller, I want test 3D models available during development, so that the workflow can be built before final manufacturer assets arrive.
40. As a developer, I want a reusable mask editor, so that furniture removal and AI fireplace placement do not duplicate brush logic.
41. As a developer, I want a clear workflow state model, so that upload, removal, mode selection, placement, and result review remain predictable.
42. As a developer, I want backend image edit operations separated by intent, so that furniture removal, fireplace generation, and 3D polish can use different prompts and validation.
43. As a developer, I want a local model catalog abstraction, so that test models can later be replaced or expanded without rewriting placement UI.
44. As a developer, I want a 3D placement component with a simple export interface, so that the raw composite can be sent to the backend for AI polish.
45. As a developer, I want the v2 workflow to avoid server-side persistence, so that the first version stays simple and does not require user accounts or storage.

## Implementation Decisions

- Furniture removal is optional. Users may skip it and proceed directly to fireplace placement.
- Furniture removal uses freehand brush marking, matching the current mask-painting interaction.
- The cleaned-room result becomes the base image for later workflow steps after the user accepts it.
- The furniture-removal review step supports try again. Users can revise the mask and regenerate the cleaned-room result.
- AI image edit mode remains conceptually the same as the current app, but operates on the accepted base image, which may be either the original room or the cleaned room.
- The existing optional fireplace reference image remains available for AI image edit mode.
- 3D fireplace models are local files for v2.
- v2 should include a small local test catalog of 3-6 models with clear names and preview thumbnails.
- Initial local models may be placeholder/test assets until real fireplace product models are available.
- Recommended initial test model names are: Classic Wall Fireplace, Modern Insert Fireplace, Tall Corner Stove, Minimal Freestanding Stove, Stone Surround Fireplace, and Compact Black Stove.
- The 3D placement workflow supports drag position, rotation via buttons or slider, scale adjustment, and reset.
- 3D placement must support mouse and touch interactions.
- The browser creates a raw composite of the selected 3D model over the room image.
- The raw composite is sent to AI image edit for polish.
- AI polish should improve lighting, shadow, perspective, and visual integration while preserving the selected model's product appearance as much as possible.
- 3D mode returns and displays both the raw 3D composite and the AI-polished result.
- Generated results do not need to persist across refreshes or sessions in v2.
- The UI supports English and Slovenian.
- The app should use a reusable workflow/state module to represent the major steps: upload, optional furniture removal, removal review, mode selection, AI edit placement, 3D placement, result review.
- The app should use a reusable mask editor module for any flow where the user paints over the image.
- The backend image-edit service should expose separate operations for furniture removal, fireplace generation, and 3D polish, even if they use the same underlying OpenAI image edit API.
- The 3D model catalog should hide the storage details of local model files and provide a small stable interface for listing models, names, thumbnails, and asset URLs.
- The 3D placement module should expose the current transform and a rendered composite export without leaking rendering internals into the broader workflow.
- The result review module should support accepting, retrying, comparing, and downloading/rendering final images.

## Testing Decisions

- The user does not require automated tests for v2 at this stage.
- Manual QA should focus on external behavior rather than implementation details.
- Manual QA should cover the complete happy path: upload room, skip furniture removal, use AI edit mode, generate fireplace.
- Manual QA should cover furniture removal: upload room, paint furniture, generate cleaned image, try again, accept cleaned image.
- Manual QA should cover AI edit after furniture removal: accept cleaned image, paint fireplace area, generate final image.
- Manual QA should cover 3D mode: select each local model, drag, rotate, scale, reset, export raw composite, generate AI polish.
- Manual QA should verify that AI polish preserves recognizable product appearance for the selected 3D model.
- Manual QA should verify that raw 3D composite and polished result are both visible in 3D mode.
- Manual QA should cover mobile/touch interactions for painting and 3D placement.
- Manual QA should cover English and Slovenian UI copy.
- Manual QA should cover failure states: missing API key, failed image edit response, no mask selected, unsupported image upload, and failed 3D model load.

## Out of Scope

- User accounts.
- Saving generation history across refreshes or sessions.
- Cloud storage for uploaded room images, masks, models, or results.
- Admin UI for managing fireplace models.
- Remote product catalog integration.
- Automatic object segmentation for furniture removal.
- Exact physical measurement, floor-plan calibration, or true room-scale AR.
- Guaranteed product-perfect AI output after polish.
- Multi-room projects or customer CRM workflows.
- Automated test implementation for the first v2 pass.

## Further Notes

- The most important product risk is model fidelity during AI polish. The prompt and review UI should make it clear that polish is intended to integrate the selected fireplace into the room while preserving product appearance.
- The most important technical risk is the 3D-to-2D composition pipeline. The implementation should keep this module isolated so placement, rendering, and export behavior can evolve without spreading rendering concerns across the app.
- Local placeholder models are acceptable for development, but final production value depends on replacing them with real fireplace product models.
- The v2 workflow should remain simple and guided. The app should feel like a step-by-step renderer, not a complex design tool.
