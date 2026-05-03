const express = require("express");
const { auth } = require("../middleware/auth");

const router = express.Router();

async function forward(req, res) {
  try {
    const base = process.env.EXTERNAL_API_BASE_URL || "";
    if (!base) return res.status(500).json({ message: "EXTERNAL_API_BASE_URL tanımlı değil." });

    const subPath = req.path.replace(/^\//, "");
    const url = `${base.replace(/\/$/, "")}/${subPath}`;

    const init = {
      method: req.method,
      headers: {
        "Content-Type": "application/json",
        ...(process.env.EXTERNAL_API_KEY
          ? { Authorization: `Bearer ${process.env.EXTERNAL_API_KEY}` }
          : {}),
      },
    };
    if (req.method !== "GET" && req.method !== "HEAD") {
      init.body = JSON.stringify(req.body || {});
    }

    const response = await fetch(url, init);
    const text = await response.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { raw: text };
    }

    if (!response.ok) {
      return res
        .status(response.status)
        .json(data || { message: "Dış API hatası." });
    }
    return res.json(data);
  } catch (error) {
    return res.status(502).json({ message: "Proxy isteği başarısız.", detail: error.message });
  }
}

router.use(auth);
router.use((req, res) => forward(req, res));

module.exports = router;
