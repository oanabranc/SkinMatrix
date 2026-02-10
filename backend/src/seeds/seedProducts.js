require("dotenv").config();
const path = require("path");
const fs = require("fs");

const connectDB = require("../config/db");
const Product = require("../models/Product");

async function run() {
  try {
    await connectDB();

    const filePath = path.join(__dirname, "products.json");
    const raw = fs.readFileSync(filePath, "utf-8");
    const products = JSON.parse(raw);

    
    await Product.deleteMany({});
    const inserted = await Product.insertMany(products);

    console.log(`Seed complete: inserted ${inserted.length} products`);
    process.exit(0);
  } catch (err) {
    console.error(" Seed failed:", err.message);
    process.exit(1);
  }
}

run();
