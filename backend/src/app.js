const express = require("express");
const cors = require("cors");
const morgan = require("morgan");

const productRoutes = require("./routes/productRoutes");
const authRoutes = require("./routes/auth");
const stateRoutes = require("./routes/state");
const reviewRoutes = require("./routes/reviews");
const userRoutes = require("./routes/users");
const friendRoutes = require("./routes/friends");
const chatRoutes = require("./routes/chat");

const app = express();

/* =====================
   MIDDLEWARE
===================== */
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(morgan("dev"));

/* =====================
   HEALTH CHECK
===================== */
app.get("/api/health", (req, res) => {
  res.json({ ok: true, message: "SkinMatrix API is running" });
});

/* =====================
   ROUTES
===================== */
app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/state", stateRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/users", userRoutes);
app.use("/api/friends", friendRoutes);
app.use("/api/chat", chatRoutes);

module.exports = app;
