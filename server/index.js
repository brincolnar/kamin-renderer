import "dotenv/config";
import cors from "cors";
import express from "express";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";

const app = express();
const upload = multer({ storage: multer.memoryStorage() });
const port = process.env.PORT || 3001;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distPath = path.resolve(__dirname, "../dist");

app.use(cors());

const toBlob = (file) =>
  new Blob([file.buffer], {
    type: file.mimetype || "image/png",
  });

const extractImageDataUrlFromOpenAI = (payload) => {
  const base64Image = payload?.data?.[0]?.b64_json;
  if (!base64Image) {
    return null;
  }

  return `data:image/png;base64,${base64Image}`;
};

const requireOpenAiKey = (response) => {
  if (process.env.OPENAI_API_KEY) {
    return true;
  }

  response.status(500).json({
    error: "Missing OPENAI_API_KEY. Add it to your environment before rendering.",
  });
  return false;
};

const callOpenAiImageEdit = async ({ images, mask, prompt }) => {
  const formData = new FormData();
  formData.append("model", process.env.OPENAI_IMAGE_MODEL || "gpt-image-2");
  formData.append("prompt", prompt);

  for (const image of images) {
    formData.append("image[]", toBlob(image.file), image.filename);
  }

  if (mask) {
    formData.append("mask", toBlob(mask.file), mask.filename);
  }

  const openAiResponse = await fetch("https://api.openai.com/v1/images/edits", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: formData,
  });

  const payload = await openAiResponse.json();

  if (!openAiResponse.ok) {
    const message = payload.error?.message ?? "OpenAI image edit failed.";
    const error = new Error(message);
    error.status = openAiResponse.status;
    throw error;
  }

  const imageDataUrl = extractImageDataUrlFromOpenAI(payload);
  if (!imageDataUrl) {
    const error = new Error("OpenAI did not return an edited image.");
    error.status = 502;
    throw error;
  }

  return imageDataUrl;
};

const handleError = (response, error) => {
  response.status(error.status || 500).json({
    error: error.message || "Unexpected server error.",
  });
};

app.get("/api/health", (_request, response) => {
  response.json({ ok: true });
});

app.post(
  "/api/remove-furniture",
  upload.fields([
    { name: "roomImage", maxCount: 1 },
    { name: "maskImage", maxCount: 1 },
  ]),
  async (request, response) => {
    try {
      if (!requireOpenAiKey(response)) {
        return;
      }

      const roomImage = request.files?.roomImage?.[0];
      const maskImage = request.files?.maskImage?.[0];

      if (!roomImage || !maskImage) {
        response.status(400).json({
          error: "roomImage and maskImage are required.",
        });
        return;
      }

      const prompt = [
        "Remove the marked furniture or object from the room image.",
        "Use the transparent area of the mask as the only editable region.",
        "Reconstruct the wall, floor, lighting, shadows, and texture naturally.",
        "Keep everything outside the transparent mask unchanged.",
        "Return one photorealistic cleaned room image.",
      ].join(" ");

      const imageUrl = await callOpenAiImageEdit({
        images: [{ file: roomImage, filename: roomImage.originalname || "room.png" }],
        mask: { file: maskImage, filename: maskImage.originalname || "mask.png" },
        prompt,
      });

      response.json({ imageUrl });
    } catch (error) {
      handleError(response, error);
    }
  },
);

app.post(
  "/api/render-fireplace",
  upload.fields([
    { name: "roomImage", maxCount: 1 },
    { name: "maskImage", maxCount: 1 },
    { name: "fireplaceReferenceImage", maxCount: 1 },
  ]),
  async (request, response) => {
    try {
      if (!requireOpenAiKey(response)) {
        return;
      }

      const roomImage = request.files?.roomImage?.[0];
      const maskImage = request.files?.maskImage?.[0];
      const fireplaceReferenceImage = request.files?.fireplaceReferenceImage?.[0];
      const fireplacePrompt = request.body.fireplacePrompt;

      if (!roomImage || !maskImage || !fireplacePrompt) {
        response.status(400).json({
          error: "roomImage, maskImage, and fireplacePrompt are required.",
        });
        return;
      }

      const prompt = [
        fireplacePrompt.trim(),
        "Edit the ROOM image by placing a realistic fireplace only in the transparent area of the MASK image.",
        "Keep everything outside the transparent masked area unchanged.",
        fireplaceReferenceImage
          ? "Use the REFERENCE image as style and design guidance for the fireplace."
          : "Choose a tasteful fireplace style that matches the room.",
        "Return one photorealistic final image.",
      ].join(" ");

      const images = [{ file: roomImage, filename: roomImage.originalname || "room.png" }];
      if (fireplaceReferenceImage) {
        images.push({
          file: fireplaceReferenceImage,
          filename: fireplaceReferenceImage.originalname || "fireplace-reference.png",
        });
      }

      const imageUrl = await callOpenAiImageEdit({
        images,
        mask: { file: maskImage, filename: maskImage.originalname || "mask.png" },
        prompt,
      });

      response.json({ imageUrl });
    } catch (error) {
      handleError(response, error);
    }
  },
);

app.post(
  "/api/polish-3d-composite",
  upload.fields([
    { name: "roomImage", maxCount: 1 },
    { name: "compositeImage", maxCount: 1 },
  ]),
  async (request, response) => {
    try {
      if (!requireOpenAiKey(response)) {
        return;
      }

      const roomImage = request.files?.roomImage?.[0];
      const compositeImage = request.files?.compositeImage?.[0];
      const modelName = request.body.modelName || "selected fireplace model";

      if (!roomImage || !compositeImage) {
        response.status(400).json({
          error: "roomImage and compositeImage are required.",
        });
        return;
      }

      const prompt = [
        `Polish the composite room image containing the ${modelName}.`,
        "Use the original room image as context and the composite image as the product placement reference.",
        "Preserve the fireplace product appearance, proportions, color, shape, and recognizable design.",
        "Improve only visual integration: lighting, contact shadows, slight perspective blending, reflections, and edge realism.",
        "Do not replace the fireplace with a different design.",
        "Keep unrelated room areas unchanged.",
        "Return one photorealistic polished final image.",
      ].join(" ");

      const imageUrl = await callOpenAiImageEdit({
        images: [
          { file: roomImage, filename: roomImage.originalname || "room.png" },
          { file: compositeImage, filename: compositeImage.originalname || "raw-composite.png" },
        ],
        prompt,
      });

      response.json({ imageUrl });
    } catch (error) {
      handleError(response, error);
    }
  },
);

app.use(express.static(distPath));

app.get(/^(?!\/api\/).*/, (request, response, next) => {
  if (request.path.startsWith("/api/")) {
    next();
    return;
  }

  response.sendFile(path.join(distPath, "index.html"));
});

app.listen(port, "0.0.0.0", () => {
  console.log(`Fireplace renderer server listening on http://0.0.0.0:${port}`);
});
