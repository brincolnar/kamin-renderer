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

function fileToInlinePart(file) {
  return {
    inline_data: {
      mime_type: file.mimetype || "image/png",
      data: file.buffer.toString("base64"),
    },
  };
}

function extractImageDataUrlFromGemini(payload) {
  const parts = (payload?.candidates || []).flatMap((candidate) => candidate?.content?.parts || []);

  for (const part of parts) {
    const inlineData = part?.inlineData || part?.inline_data;
    if (!inlineData?.data) {
      continue;
    }

    return `data:${inlineData.mimeType || inlineData.mime_type || "image/png"};base64,${inlineData.data}`;
  }

  return null;
}

app.get("/api/health", (_request, response) => {
  response.json({ ok: true });
});

app.post(
  "/api/render-fireplace",
  upload.fields([
    { name: "roomImage", maxCount: 1 },
    { name: "maskImage", maxCount: 1 },
    { name: "fireplaceReferenceImage", maxCount: 1 },
  ]),
  async (request, response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        response.status(500).json({
          error: "Missing GEMINI_API_KEY. Add it to your environment before rendering.",
        });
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

      const geminiModel = process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image-preview";
      const prompt = [
        fireplacePrompt.trim(),
        "Edit the ROOM image by placing a realistic fireplace only in the transparent area of the MASK image.",
        "Keep everything outside the transparent masked area unchanged.",
        fireplaceReferenceImage
          ? "Use the REFERENCE image as style and design guidance for the fireplace."
          : "Choose a tasteful fireplace style that matches the room.",
        "Return one photorealistic final image.",
      ].join(" ");

      const requestBody = {
        contents: [
          {
            role: "user",
            parts: [
              { text: prompt },
              { text: "ROOM image:" },
              fileToInlinePart(roomImage),
              { text: "MASK image (transparent area marks the edit region):" },
              fileToInlinePart(maskImage),
              ...(fireplaceReferenceImage
                ? [{ text: "REFERENCE fireplace image:" }, fileToInlinePart(fireplaceReferenceImage)]
                : []),
            ],
          },
        ],
        generationConfig: {
          responseModalities: ["TEXT", "IMAGE"],
        },
      };

      const geminiResponse = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(requestBody),
        },
      );

      const payload = await geminiResponse.json();

      if (!geminiResponse.ok) {
        response.status(geminiResponse.status).json({
          error: payload.error?.message ?? "Gemini image edit failed.",
        });
        return;
      }

      const imageDataUrl = extractImageDataUrlFromGemini(payload);
      if (!imageDataUrl) {
        response.status(502).json({
          error: "Gemini did not return an edited image.",
        });
        return;
      }

      response.json({
        imageUrl: imageDataUrl,
      });
    } catch (error) {
      response.status(500).json({
        error: error.message || "Unexpected server error.",
      });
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
