import express from "express";
import { verifyEmail } from "./core/verifyEmail";

const app = express();

app.get("/", (_, res) => {
  res.send("Email Verification Module is running");
});

app.get("/verify", async (req, res) => {
  const email = req.query.email as string;

  if (!email) {
    return res.status(400).json({
      error: "Email query parameter is required",
    });
  }

  const result = await verifyEmail(email);

  res.json(result);
});

const PORT = 3001;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});