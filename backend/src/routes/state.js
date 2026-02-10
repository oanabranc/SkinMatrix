const express = require("express");
const UserState = require("../models/UserState");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();


router.get("/", requireAuth, async (req, res) => {
  try {
    const doc = await UserState.findOne({ userId: req.userId });
    return res.json(doc?.state || {});
  } catch (err) {
    console.error("GET STATE ERROR:", err);
    return res.status(500).json({ message: "Server error", error: err.message });
  }
});


router.put("/", requireAuth, async (req, res) => {
  try {
    const incoming = req.body || {};

    const doc = await UserState.findOneAndUpdate(
      { userId: req.userId },
      { $set: { state: incoming } },
      { new: true, upsert: true }
    );

    return res.json({ ok: true, state: doc.state });
  } catch (err) {
    console.error("PUT STATE ERROR:", err);
    return res.status(500).json({ message: "Server error", error: err.message });
  }
});

module.exports = router;
