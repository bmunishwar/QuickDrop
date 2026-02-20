const express = require("express");
const config = require("config");
const { GoogleGenerativeAI } = require("@google/generative-ai");

const auth = require("../middleware/middleware");
const Item = require("../models/Item");
const Order = require("../models/Order");

const router = express.Router();
const modelCandidates = [
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-flash-latest",
];

const toId = (value) => String(value || "");

const normalizeProducts = (products) =>
  (Array.isArray(products) ? products : [])
    .map((product) => ({
      _id: toId(product._id || product.id),
      name: product.name,
      category: product.category,
      description: product.description || "",
      price: Number(product.price) || 0,
      stock: Number(product.stock) || 0,
      imageUrl: product.imageUrl || "",
    }))
    .filter((product) => product._id && product.name && product.category);

const normalizeOrderHistory = (orders) =>
  (Array.isArray(orders) ? orders : [])
    .map((order) => ({
      orderId: order.orderId || "",
      createdAt: order.createdAt || new Date().toISOString(),
      items: (Array.isArray(order.items) ? order.items : [])
        .map((item) => ({
          itemId: toId(item.itemId),
          quantity: Number(item.quantity) || 0,
        }))
        .filter((item) => item.itemId && item.quantity > 0),
    }))
    .filter((order) => order.items.length > 0);

const buildFallbackRecommendations = ({ availableProducts, orderHistory }) => {
  const productById = new Map(availableProducts.map((product) => [toId(product._id), product]));
  const categoryScores = new Map();
  const itemPurchaseCount = new Map();

  for (const order of orderHistory) {
    for (const item of order.items) {
      const itemId = toId(item.itemId);
      const quantity = Number(item.quantity) || 0;
      const product = productById.get(itemId);

      if (product) {
        const category = product.category;
        categoryScores.set(category, (categoryScores.get(category) || 0) + quantity);
      }

      itemPurchaseCount.set(itemId, (itemPurchaseCount.get(itemId) || 0) + quantity);
    }
  }

  const hasHistory = orderHistory.length > 0;

  const ranked = [...availableProducts]
    .map((product) => {
      const productId = toId(product._id);
      const categoryWeight = categoryScores.get(product.category) || 0;
      const purchasePenalty = itemPurchaseCount.get(productId) || 0;
      const stockBonus = Math.min(20, Number(product.stock) || 0) / 20;
      const score = hasHistory
        ? categoryWeight * 10 - purchasePenalty * 1.2 + stockBonus
        : stockBonus + (Number(product.price) <= 120 ? 0.5 : 0);

      return { product, score };
    })
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.product)
    .slice(0, 8);

  return ranked;
};

const extractRecommendedIds = (rawText) => {
  if (!rawText || typeof rawText !== "string") return [];

  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```json\s*([\s\S]*?)```/i);
  const jsonCandidate = fencedMatch ? fencedMatch[1] : trimmed;

  try {
    const parsed = JSON.parse(jsonCandidate);
    if (Array.isArray(parsed)) {
      return parsed.map((id) => toId(id)).filter(Boolean);
    }

    if (Array.isArray(parsed.recommendedItemIds)) {
      return parsed.recommendedItemIds.map((id) => toId(id)).filter(Boolean);
    }

    return [];
  } catch {
    const arrayMatch = jsonCandidate.match(/\[[\s\S]*\]/);
    if (!arrayMatch) return [];

    try {
      const parsed = JSON.parse(arrayMatch[0]);
      return Array.isArray(parsed) ? parsed.map((id) => toId(id)).filter(Boolean) : [];
    } catch {
      return [];
    }
  }
};

const fetchLLMRecommendations = async ({ availableProducts, orderHistory }) => {
  const apiKey = config.get("geminiApiKey");
  if (!apiKey || apiKey.includes("PUT_YOUR")) {
    return null;
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const prompt = [
    "You are a recommendation engine for quick-commerce.",
    "Given available products and user order history, return product IDs that best match user behavior.",
    "Rules:",
    "1) Recommend only from availableProducts IDs.",
    "2) Output STRICT JSON only.",
    "3) Output format: {\"recommendedItemIds\":[\"id1\",\"id2\"]}",
    "4) Return up to 8 IDs.",
    "",
    `availableProducts=${JSON.stringify(
      availableProducts.map((product) => ({
        _id: product._id,
        name: product.name,
        category: product.category,
        price: product.price,
        stock: product.stock,
      }))
    )}`,
    `orderHistory=${JSON.stringify(orderHistory)}`,
  ].join("\n");

  for (const modelName of modelCandidates) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const response = await model.generateContent(prompt);
      const text = response?.response?.text() || "";
      const recommendedIds = extractRecommendedIds(text);

      if (recommendedIds.length > 0) {
        return { recommendedIds, modelName };
      }
    } catch (err) {
      console.error(`LLM model ${modelName} failed:`, err.message);
    }
  }

  return null;
};

router.post("/", auth, async (req, res) => {
  try {
    const bodyProducts = normalizeProducts(req.body.availableProducts);
    const bodyOrderHistory = normalizeOrderHistory(req.body.orderHistory);

    const availableProducts =
      bodyProducts.length > 0
        ? bodyProducts
        : normalizeProducts(await Item.find().sort({ createdAt: 1 }).lean());

    const orderHistory =
      bodyOrderHistory.length > 0
        ? bodyOrderHistory
        : normalizeOrderHistory(
            await Order.find({ user: req.user.id })
              .sort({ createdAt: -1 })
              .limit(30)
              .lean()
          );

    if (availableProducts.length === 0) {
      return res.status(400).json({ msg: "No products available for recommendation." });
    }

    const productsById = new Map(availableProducts.map((product) => [toId(product._id), product]));

    let source = "fallback";
    let recommendations = [];
    let llmModelUsed = null;

    try {
      const llmResult = await fetchLLMRecommendations({ availableProducts, orderHistory });
      if (llmResult && Array.isArray(llmResult.recommendedIds) && llmResult.recommendedIds.length > 0) {
        const selected = llmResult.recommendedIds
          .map((id) => productsById.get(toId(id)))
          .filter(Boolean);

        if (selected.length > 0) {
          recommendations = selected.slice(0, 8);
          source = "llm";
          llmModelUsed = llmResult.modelName;
        }
      }
    } catch (err) {
      console.error("LLM recommendation failed:", err.message);
    }

    if (recommendations.length === 0) {
      recommendations = buildFallbackRecommendations({
        availableProducts,
        orderHistory,
      });
      source = "fallback";
    }

    return res.json({
      source,
      recommendations,
      llmModelUsed,
      context: {
        consideredProducts: availableProducts.length,
        consideredOrders: orderHistory.length,
      },
    });
  } catch (err) {
    console.error(err.message);
    return res.status(500).json({ msg: "Unable to generate recommendations right now." });
  }
});

module.exports = router;
