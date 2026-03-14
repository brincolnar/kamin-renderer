import "dotenv/config";
import cors from "cors";
import express from "express";
import multer from "multer";

const app = express();
const upload = multer({ storage: multer.memoryStorage() });
const port = process.env.PORT || 3001;

app.use(cors());

function chooseSize(width, height) {
  const aspect = width / height;

  if (aspect > 1.2) {
    return "1536x1024";
  }

  if (aspect < 0.8) {
    return "1024x1536";
  }

  return "1024x1024";
}

app.get("/api/health", (_request, response) => {
  response.json({ ok: true });
});

app.post(
  "/api/render-fireplace",
  upload.fields([
    { name: "roomImage", maxCount: 1 },
    { name: "maskImage", maxCount: 1 },
  ]),
  async (request, response) => {
    try {
      if (!process.env.OPENAI_API_KEY) {
        response.status(500).json({
          error: "Missing OPENAI_API_KEY. Add it to your environment before rendering.",
        });
        return;
      }

      const roomImage = request.files?.roomImage?.[0];
      const maskImage = request.files?.maskImage?.[0];
      const fireplacePrompt = request.body.fireplacePrompt;

      if (!roomImage || !maskImage || !fireplacePrompt) {
        response.status(400).json({
          error: "roomImage, maskImage, and fireplacePrompt are required.",
        });
        return;
      }

      const prompt = fireplacePrompt;

      const formData = new FormData();
      const roomFile = new File([roomImage.buffer], roomImage.originalname, {
        type: roomImage.mimetype,
      });
      const maskFile = new File([maskImage.buffer], maskImage.originalname, {
        type: maskImage.mimetype,
      });

      formData.append("model", process.env.OPENAI_IMAGE_MODEL || "chatgpt-image-latest");
      formData.append("image[]", roomFile);
      formData.append("mask", maskFile);
      formData.append("prompt", prompt);
      formData.append("input_fidelity", "high");
      formData.append("output_format", "png");
      formData.append(
        "size",
        chooseSize(
          Number.parseInt(request.body.imageWidth, 10) || 4,
          Number.parseInt(request.body.imageHeight, 10) || 3,
        ),
      );

      const openAiResponse = await fetch("https://api.openai.com/v1/images/edits", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: formData,
      });

      const payload = await openAiResponse.json();

      if (!openAiResponse.ok) {
        response.status(openAiResponse.status).json({
          error: payload.error?.message ?? "OpenAI image edit failed.",
        });
        return;
      }

      const imageBase64 = payload.data?.[0]?.b64_json;
      const imageUrl = payload.data?.[0]?.url;

      if (!imageBase64 && !imageUrl) {
        response.status(502).json({
          error: "OpenAI did not return an edited image.",
        });
        return;
      }

      response.json({
        imageUrl: imageBase64 ? `data:image/png;base64,${imageBase64}` : imageUrl,
      });
    } catch (error) {
      response.status(500).json({
        error: error.message || "Unexpected server error.",
      });
    }
  },
);

app.listen(port, () => {
  console.log(`Fireplace renderer server listening on http://localhost:${port}`);
});
