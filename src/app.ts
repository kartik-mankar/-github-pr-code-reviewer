import express from "express";
import { webhookHandler } from "./webhook/handler";

export const app = express();

// GitHub signature verification requires the exact raw body bytes.
app.post("/webhooks/github", express.raw({ type: "application/json", limit: "1mb" }), webhookHandler);

app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.use((_req, res) => {
  res.status(404).json({ error: "Not found." });
});
