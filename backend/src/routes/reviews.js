const express = require("express");
const Review = require("../models/Review");
const User = require("../models/User");
const UserState = require("../models/UserState");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

// Public: list all reviews (latest first)
router.get("/", async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit || 100), 300);

    const [items, statsArr] = await Promise.all([
      Review.find({}).sort({ createdAt: -1 }).limit(limit).lean(),
      Review.aggregate([
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            avgRating: { $avg: "$rating" },
          },
        },
      ]),
    ]);

    const stats = statsArr?.[0]
      ? {
          count: statsArr[0].count,
          avgRating: Number(statsArr[0].avgRating || 0),
        }
      : { count: 0, avgRating: 0 };

    return res.json({ items, stats });
  } catch (err) {
    console.error("GET REVIEWS ERROR:", err);
    return res.status(500).json({ message: "Server error", error: err.message });
  }
});

// Auth: add a review (name + avatar pulled from DB)
router.post("/", requireAuth, async (req, res) => {
  try {
    const comment = String(req.body?.comment || "").trim();
    const ratingRaw = req.body?.rating;
    const rating = Number(ratingRaw);

    if (!comment) return res.status(400).json({ message: "Missing comment" });
    if (comment.length > 1200) {
      return res.status(400).json({ message: "Comment too long" });
    }

    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ message: "Rating invalid (1..5)" });
    }

    const u = await User.findById(req.userId).select("_id name email");
    if (!u) return res.status(404).json({ message: "User not found" });

    const st = await UserState.findOne({ userId: req.userId }).lean();
    const profile = st?.state?.profile || {};
    const displayName = String(profile.displayName || "").trim();

    const name = (displayName || u.name || u.email || "Utilizator").trim();
    const avatarDataUrl = String(profile.avatarDataUrl || "");

    const created = await Review.create({
      userId: u._id,
      name,
      avatarDataUrl,
      comment,
      rating,
    });

    return res.status(201).json(created);
  } catch (err) {
    console.error("POST REVIEW ERROR:", err);
    return res.status(500).json({ message: "Server error", error: err.message });
  }
});

// Auth: delete own review
router.delete("/:id", requireAuth, async (req, res) => {
  try {
    const id = req.params.id;
    const r = await Review.findById(id);
    if (!r) return res.status(404).json({ message: "Review not found" });

    if (String(r.userId) !== String(req.userId)) {
      return res.status(403).json({ message: "Not allowed" });
    }

    await Review.deleteOne({ _id: id });
    return res.json({ ok: true });
  } catch (err) {
    console.error("DELETE REVIEW ERROR:", err);
    return res.status(500).json({ message: "Server error", error: err.message });
  }
});

module.exports = router;
