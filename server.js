// server.js — backend for "Sketch It" AI pencil drawing generator
// This server keeps the Hugging Face API token secret.
// The frontend website never sees the token — it only talks to this server.

const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

const HF_TOKEN = process.env.HF_TOKEN; // set this in Render's Environment Variables, never in code
const MODEL_URL = "https://api-inference.huggingface.co/models/stabilityai/stable-diffusion-2-1";

app.get("/", (req, res) => {
  res.send("Sketch It backend is running.");
});

app.post("/generate", async (req, res) => {
  try {
    const { prompt } = req.body;

    if (!prompt || !prompt.trim()) {
      return res.status(400).json({ error: "Please describe what to draw." });
    }
    if (!HF_TOKEN) {
      return res.status(500).json({ error: "Server is missing its API token. Set HF_TOKEN in environment variables." });
    }

    const hfResponse = await fetch(MODEL_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${HF_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ inputs: prompt }),
    });

    if (!hfResponse.ok) {
      let errMsg = `Request failed (status ${hfResponse.status}).`;
      try {
        const errJson = await hfResponse.json();
        if (errJson.error) {
          errMsg = errJson.error.includes("loading")
            ? "The model is waking up — this can take 20-60 seconds. Please try again shortly."
            : errJson.error;
        }
      } catch (e) {}
      return res.status(502).json({ error: errMsg });
    }

    const contentType = hfResponse.headers.get("content-type") || "";
    if (!contentType.startsWith("image/")) {
      return res.status(502).json({ error: "The service didn't return an image. Please try again." });
    }

    const arrayBuffer = await hfResponse.arrayBuffer();
    res.set("Content-Type", contentType);
    res.send(Buffer.from(arrayBuffer));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong on the server. Please try again." });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Sketch It backend listening on port ${PORT}`);
});
