const express = require("express");
const User = require("../models/User");
const UserState = require("../models/UserState");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

async function attachProfile(users) {
  const ids = users.map((u) => String(u._id));
  const states = await UserState.find({ userId: { $in: ids } }).lean();
  const map = new Map(states.map((s) => [String(s.userId), s.state || {}]));

  return users.map((u) => {
    const st = map.get(String(u._id)) || {};
    const profile = st.profile || {};
    return {
      _id: u._id,
      email: u.email,
      name: u.name,
      displayName: profile.displayName || u.name,
      avatarDataUrl: profile.avatarDataUrl || "",
    };
  });
}

// Search users by name/email (for adding friends)
router.get("/search", requireAuth, async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (!q) return res.json([]);

  const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const list = await User.find(
    {
      _id: { $ne: req.userId },
      $or: [{ name: re }, { email: re }],
    },
    { passwordHash: 0 }
  )
    .limit(15)
    .lean();

  const withProfile = await attachProfile(list);
  res.json(withProfile);
});

module.exports = router;
