const path = require("path");
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const dotenv = require("dotenv");
const { optionalAuth } = require("./middleware/auth");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const clients = new Set();

app.use(
  cors({
    origin: process.env.CLIENT_URL?.split(",") || ["http://localhost:5173"],
    credentials: true,
  })
);
app.use(express.json({ limit: "5mb" }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.locals.broadcastEvent = (type, payload = {}) => {
  const data = `data: ${JSON.stringify({ type, ...payload })}\n\n`;
  for (const client of clients) client.write(data);
};

app.get("/api/events", optionalAuth, (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();
  res.write(`data: ${JSON.stringify({ type: "connected", at: Date.now() })}\n\n`);

  clients.add(res);
  const heartbeat = setInterval(() => {
    res.write(`data: ${JSON.stringify({ type: "ping", at: Date.now() })}\n\n`);
  }, 25000);

  req.on("close", () => {
    clearInterval(heartbeat);
    clients.delete(res);
  });
});

app.use("/api/auth", require("./routes/auth"));
app.use("/api/units", require("./routes/units"));
app.use("/api/units", require("./routes/contents"));
app.use("/api/progress", require("./routes/progress"));
app.use("/api/hearts", require("./routes/hearts"));
app.use("/api/badges", require("./routes/badgesPublic"));
app.use("/api/premium", require("./routes/premium"));
app.use("/api/shop", require("./routes/shop"));
app.use("/api/proxy", require("./routes/proxy"));
app.use("/api/admin", require("./routes/admin"));
app.use("/api/clubs", require("./routes/clubs"));
app.use("/api/posts", require("./routes/posts"));
app.use("/api/reports", require("./routes/reports"));
app.use("/api/announcements", require("./routes/announcements"));
app.use("/api/leaderboard", require("./routes/leaderboard"));

app.get("/health", (req, res) => res.json({ ok: true }));

async function start() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    app.listen(PORT, () => {
      // eslint-disable-next-line no-console
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error("Server startup error:", error.message);
    process.exit(1);
  }
}

start();
