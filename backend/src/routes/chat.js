const express = require("express");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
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

async function ensureFriends(userA, userB) {
  const pair = sortPair(userA, userB);
  const f = await Friendship.findOne({ users: pair }).lean();
  return !!f;
}

// List conversations for current user (includes participant profiles)
router.get("/conversations", requireAuth, async (req, res) => {
  const my = String(req.userId);
  const convos = await Conversation.find({ participants: my }).sort({ lastMessageAt: -1, updatedAt: -1 }).lean();
  const otherIds = convos
    .map((c) => c.participants.map(String).find((x) => x !== my))
    .filter(Boolean);

  const others = await getPublicUsers(otherIds);
  const omap = new Map(others.map((u) => [String(u._id), u]));

  res.json(
    convos.map((c) => {
      const otherId = c.participants.map(String).find((x) => x !== my);
      return {
        _id: c._id,
        other: omap.get(String(otherId)) || null,
        lastMessageAt: c.lastMessageAt,
        lastMessagePreview: c.lastMessagePreview || "",
        updatedAt: c.updatedAt,
      };
    })
  );
});

// Ensure conversation with a friend
router.post("/conversations/with/:userId", requireAuth, async (req, res) => {
  const otherId = req.params.otherUserId || req.params.userId;
  const pair = [req.userId, otherId].sort();

  const convo = await Conversation.findOneAndUpdate(
    { participants: pair },
    { $setOnInsert: { participants: pair } },
    { new: true, upsert: true }
  );

  return res.json(convo);

});

// Get messages (paged)
router.get("/messages/:conversationId", requireAuth, async (req, res) => {
  const conversationId = String(req.params.conversationId || "");
  const limit = Math.min(80, Math.max(10, Number(req.query.limit || 50)));
  const before = req.query.before ? new Date(String(req.query.before)) : null;

  const convo = await Conversation.findById(conversationId).lean();
  if (!convo) return res.status(404).json({ message: "Conversation not found" });
  if (!convo.participants.map(String).includes(String(req.userId))) return res.status(403).json({ message: "Forbidden" });

  const q = { conversationId };
  if (before && !Number.isNaN(before.getTime())) q.createdAt = { $lt: before };

  const msgs = await Message.find(q).sort({ createdAt: -1 }).limit(limit).lean();
  // return ascending for UI
  res.json(msgs.reverse());
});

// Send message (text or image)
router.post("/messages/:conversationId", requireAuth, async (req, res) => {
  const conversationId = String(req.params.conversationId || "");
  const { text = "", imageDataUrl = "" } = req.body || {};

  const convo = await Conversation.findById(conversationId);
  if (!convo) return res.status(404).json({ message: "Conversation not found" });
  if (!convo.participants.map(String).includes(String(req.userId))) return res.status(403).json({ message: "Forbidden" });

  const otherId = convo.participants.map(String).find((x) => x !== String(req.userId));
  const ok = await ensureFriends(req.userId, otherId);
  if (!ok) return res.status(403).json({ message: "You must be friends to chat" });

  const cleanText = String(text || "").trim();
  const cleanImg = String(imageDataUrl || "").trim();
  if (!cleanText && !cleanImg) return res.status(400).json({ message: "Empty message" });

  let type = "text";
  let preview = cleanText;
  if (cleanImg) {
    type = "image";
    preview = "📷 Imagine";
  }

  // Basic size guard for DataURL images
  if (cleanImg && cleanImg.length > 4_000_000) {
    return res.status(413).json({ message: "Imagine prea mare (max ~4MB dataURL)." });
  }

  const msg = await Message.create({
    conversationId,
    senderId: req.userId,
    type,
    text: cleanText,
    imageDataUrl: cleanImg,
  });

  convo.lastMessageAt = msg.createdAt;
  convo.lastMessagePreview = (preview || "").slice(0, 120);
  await convo.save();

  res.json(msg);
});

module.exports = router;
