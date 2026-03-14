# Kamin Renderer

A React-based fireplace visualizer for placing a generated fireplace into an uploaded room photo.

## What it does

1. Upload a room image.
2. Drag over the image to mark the fireplace placement area.
3. Choose a fireplace type.
4. Send the room image plus a mask to the backend.
5. The backend calls OpenAI image editing and returns the rendered result.

## Stack

- React + Vite frontend
- Express backend for secure OpenAI API calls
- OpenAI `/v1/images/edits` integration

## Examples

"Place a cozy fireplace in the masked area"

image.png

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create your environment file:

```bash
cp .env.example .env
```

3. Add your OpenAI key to `.env`.

4. Start the app:

```bash
npm run dev
```

The frontend runs on `http://localhost:5173` and proxies API calls to the backend on `http://localhost:3001`.

## OpenAI model note

The server defaults to `gpt-image-1.5` for image edits. If you want to test a different compatible image model later, you can change `OPENAI_IMAGE_MODEL` in `.env`.

## Next improvements

- Add resize handles for precise selection editing
- Support multiple fireplace styles and reference images
- Add generation history and download/export
- Tune prompts based on fireplace dimensions and wall type
