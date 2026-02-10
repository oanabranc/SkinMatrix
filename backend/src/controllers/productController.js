const Product = require("../models/Product");

async function listProducts(req, res, next) {
  try {
    const q = (req.query.q || "").trim();
    const limit = Math.min(parseInt(req.query.limit || "50", 10), 200);

    const query = q ? { $text: { $search: q } } : {};

    const products = await Product.find(query).limit(limit);
    res.json(products);
  } catch (err) {
    next(err);
  }
}

module.exports = { listProducts };
