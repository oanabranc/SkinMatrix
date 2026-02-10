const express = require("express");
const FriendRequest = require("../models/FriendRequest");
const Friendship = require("../models/Friendship");
const User = require("../models/User");
const UserState = require("../models/UserState");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

function sortPair(a, b) {
  return [String(a), String(b)].sort();
}

async function getPublicUsers(userIds) {
  const ids = userIds.map((x) => String(x));
  const users = await User.find({ _id: { $in: ids } }, { passwordHash: 0 }).lean();
  const states = await UserState.find({ userId: { $in: ids } }).lean();
  const smap = new Map(states.map((s) => [String(s.userId), s.state || {}]));
  return users.map((u) => {
    const st = smap.get(String(u._id)) || {};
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

// List my friends
router.get("/", requireAuth, async (req, res) => {
  const my = String(req.userId);
  const edges = await Friendship.find({ users: my }).lean();
  const friendIds = edges
    .map((e) => e.users.map(String))
    .map((pair) => pair.find((x) => x !== my))
    .filter(Boolean);

  const users = await getPublicUsers(friendIds);
  res.json(users);
});

// Incoming pending requests
router.get("/requests", requireAuth, async (req, res) => {
  const incoming = await FriendRequest.find({ toUserId: req.userId, status: "pending" })
    .sort({ createdAt: -1 })
    .lean();

  const fromIds = incoming.map((r) => r.fromUserId);
  const fromUsers = await getPublicUsers(fromIds);
  const uMap = new Map(fromUsers.map((u) => [String(u._id), u]));

  res.json(
    incoming.map((r) => ({
      _id: r._id,
      createdAt: r.createdAt,
      from: uMap.get(String(r.fromUserId)) || null,
    }))
  );
});

// Send request
router.post("/request", requireAuth, async (req, res) => {
  const toUserId = String(req.body.toUserId || "");
  if (!toUserId) return res.status(400).json({ message: "Missing toUserId" });
  if (toUserId === String(req.userId)) return res.status(400).json({ message: "Cannot friend yourself" });

  const pair = sortPair(req.userId, toUserId);
  const existingFriendship = await Friendship.findOne({ users: pair });
  if (existingFriendship) return res.status(400).json({ message: "Already friends" });

  // If they already sent me a request -> accept it
  const reciprocal = await FriendRequest.findOne({ fromUserId: toUserId, toUserId: req.userId, status: "pending" });
  if (reciprocal) {
    reciprocal.status = "accepted";
    await reciprocal.save();
    await Friendship.updateOne(
    { users: pair },
    { $setOnInsert: { users: pair } },
    { upsert: true }
  );
    return res.json({ ok: true, accepted: true });
  }

  try {
    await FriendRequest.create({ fromUserId: req.userId, toUserId, status: "pending" });
    return res.json({ ok: true, accepted: false });
  } catch (e) {
    // Duplicate pending
    return res.status(400).json({ message: "Request already sent" });
  }
});

// Accept request
router.post("/accept", requireAuth, async (req, res) => {
  const requestId = String(req.body.requestId || "");
  if (!requestId) return res.status(400).json({ message: "Missing requestId" });

  const r = await FriendRequest.findOne({ _id: requestId, toUserId: req.userId, status: { $in: ["pending", "accepted"] } });
  if (!r) return res.status(404).json({ message: "Request not found" });

  if (r.status === "pending") {
    r.status = "accepted";
    await r.save();
  }
const pair = sortPair(r.fromUserId, r.toUserId);
  await Friendship.updateOne(
    { users: pair },
    { $setOnInsert: { users: pair } },
    { upsert: true }
  );
  res.json({ ok: true });
});

// Reject request
router.post("/reject", requireAuth, async (req, res) => {
  const requestId = String(req.body.requestId || "");
  if (!requestId) return res.status(400).json({ message: "Missing requestId" });

  const r = await FriendRequest.findOne({ _id: requestId, toUserId: req.userId, status: "pending" });
  if (!r) return res.status(404).json({ message: "Request not found" });
  r.status = "rejected";
  await r.save();
  res.json({ ok: true });
});

module.exports = router;
