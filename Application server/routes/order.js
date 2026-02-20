const express = require("express");
const { v4: uuidv4 } = require("uuid");
const mongoose = require("mongoose");
const config = require("config");

const auth = require("../middleware/middleware");
const Item = require("../models/Item");
const Order = require("../models/Order");

const router = express.Router();
const orderProcessingBaseUrl = config.get("orderProcessingBaseUrl") || "http://localhost:5001";

const defaultProducts = [
  {
    name: "Farm Fresh Milk 1L",
    category: "Dairy",
    description: "Pasteurized full-cream milk.",
    price: 72,
    imageUrl: "/product-images/milk.svg",
    stock: 120,
  },
  {
    name: "Whole Wheat Bread",
    category: "Bakery",
    description: "Soft whole wheat loaf.",
    price: 45,
    imageUrl: "/product-images/bread.svg",
    stock: 80,
  },
  {
    name: "Free-Range Eggs (12 pcs)",
    category: "Dairy",
    description: "Fresh free-range eggs.",
    price: 110,
    imageUrl: "/product-images/eggs.svg",
    stock: 90,
  },
  {
    name: "Bananas (1 kg)",
    category: "Fruits",
    description: "Ripe, naturally sweet bananas.",
    price: 56,
    imageUrl: "/product-images/bananas.svg",
    stock: 140,
  },
  {
    name: "Tomatoes (1 kg)",
    category: "Vegetables",
    description: "Fresh red tomatoes.",
    price: 38,
    imageUrl: "/product-images/tomatoes.svg",
    stock: 120,
  },
  {
    name: "Basmati Rice 5kg",
    category: "Staples",
    description: "Premium long-grain basmati rice.",
    price: 410,
    imageUrl: "/product-images/rice.svg",
    stock: 60,
  },
  {
    name: "Orange Juice 1L",
    category: "Beverages",
    description: "No added sugar orange juice.",
    price: 120,
    imageUrl: "/product-images/juice.svg",
    stock: 70,
  },
  {
    name: "Potato Chips 100g",
    category: "Snacks",
    description: "Crispy salted chips.",
    price: 30,
    imageUrl: "/product-images/chips.svg",
    stock: 200,
  },
];

const ensureProducts = async () => {
  const count = await Item.estimatedDocumentCount();
  if (count === 0) {
    await Item.insertMany(defaultProducts);
    return;
  }

  // Keep seeded image URLs stable for already-existing product records.
  const imageUpdateOps = defaultProducts.map((product) => ({
    updateOne: {
      filter: { name: product.name },
      update: { $set: { imageUrl: product.imageUrl } },
      upsert: false,
    },
  }));
  if (imageUpdateOps.length > 0) {
    await Item.bulkWrite(imageUpdateOps);
  }
};

const isValidLocation = (location) => {
  if (!location || typeof location !== "object") return false;
  const x = Number(location.x);
  const y = Number(location.y);
  return Number.isFinite(x) && Number.isFinite(y);
};

const callOrderProcessing = async ({ userLocation, items }) => {
  const response = await fetch(`${orderProcessingBaseUrl}/api/process-order`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ userLocation, items }),
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.msg || "Order processing service failed.");
  }

  return payload;
};

const getLiveStatus = (order) => {
  const now = Date.now();
  if (now >= new Date(order.lifecycle.deliveredAt).getTime()) return "DELIVERED";
  if (now >= new Date(order.lifecycle.outForDeliveryAt).getTime()) return "OUT_FOR_DELIVERY";
  if (now >= new Date(order.lifecycle.packedAt).getTime()) return "PACKED";
  return "PLACED";
};

router.get("/products", auth, async (_req, res) => {
  try {
    await ensureProducts();
    const items = await Item.find().sort({ createdAt: 1 });
    return res.json({ items });
  } catch (err) {
    console.error(err.message);
    return res.status(500).json({ msg: "Unable to load products right now." });
  }
});

router.post("/checkout", auth, async (req, res) => {
  try {
    const cartItems = Array.isArray(req.body.cartItems) ? req.body.cartItems : [];
    const userLocation = req.body.userLocation;

    if (cartItems.length === 0) {
      return res.status(400).json({ msg: "Your cart is empty. Add items before checkout." });
    }

    if (!isValidLocation(userLocation)) {
      return res.status(400).json({ msg: "Enter valid location coordinates (x, y) for checkout." });
    }

    const itemIds = cartItems.map((item) => item.itemId);
    const invalidItemId = itemIds.find((id) => !mongoose.Types.ObjectId.isValid(id));
    if (invalidItemId) {
      return res.status(400).json({ msg: "One or more cart items are invalid." });
    }

    const productDocs = await Item.find({ _id: { $in: itemIds } });
    const productMap = new Map(productDocs.map((doc) => [doc._id.toString(), doc]));

    let itemCount = 0;
    let totalAmount = 0;
    const orderItems = [];
    const stockUpdates = [];

    for (const cartItem of cartItems) {
      const quantity = Number(cartItem.quantity);
      if (!Number.isInteger(quantity) || quantity < 1) {
        return res.status(400).json({ msg: "Item quantity must be at least 1." });
      }

      const product = productMap.get(String(cartItem.itemId));
      if (!product) {
        return res.status(400).json({ msg: "A cart item is no longer available." });
      }

      if (quantity > product.stock) {
        return res.status(400).json({
          msg: `Only ${product.stock} unit(s) left for ${product.name}.`,
        });
      }

      const lineTotal = Number((product.price * quantity).toFixed(2));
      itemCount += quantity;
      totalAmount += lineTotal;

      orderItems.push({
        itemId: product._id,
        name: product.name,
        price: product.price,
        quantity,
        lineTotal,
      });

      stockUpdates.push({
        updateOne: {
          filter: { _id: product._id },
          update: { $inc: { stock: -quantity } },
        },
      });
    }

    let processing;
    try {
      processing = await callOrderProcessing({
        userLocation,
        items: orderItems.map((item) => ({ itemId: item.itemId, quantity: item.quantity })),
      });
    } catch (serviceErr) {
      return res.status(502).json({
        msg: `Unable to process logistics right now. ${serviceErr.message}`,
      });
    }

    const order = new Order({
      orderId: `QD-${uuidv4().slice(0, 8).toUpperCase()}`,
      user: req.user.id,
      items: orderItems,
      itemCount,
      totalAmount: Number(totalAmount.toFixed(2)),
      userLocation: { x: Number(userLocation.x), y: Number(userLocation.y) },
      nearestWarehouse: processing.nearestWarehouse,
      nearestHotspot: processing.nearestHotspot,
      distances: processing.distances,
      delays: processing.delays,
      totalDeliveryTimeSeconds: processing.totalDeliveryTimeSeconds,
      totalFulfilmentTimeSeconds: processing.totalFulfilmentTimeSeconds,
      status: "PLACED",
      estimatedDeliveryTimeMinutes: Math.max(1, Math.ceil(processing.totalFulfilmentTimeSeconds / 60)),
      lifecycle: processing.lifecycle,
    });

    await order.save();
    if (stockUpdates.length > 0) {
      await Item.bulkWrite(stockUpdates);
    }

    return res.status(201).json({
      msg: "Checkout successful. Your order has been placed.",
      order: {
        id: order.id,
        orderId: order.orderId,
        itemCount: order.itemCount,
        totalAmount: order.totalAmount,
        status: order.status,
        estimatedDeliveryTimeMinutes: order.estimatedDeliveryTimeMinutes,
        nearestWarehouse: order.nearestWarehouse,
        nearestHotspot: order.nearestHotspot,
        totalDeliveryTimeSeconds: order.totalDeliveryTimeSeconds,
        createdAt: order.createdAt,
      },
    });
  } catch (err) {
    console.error(err.message);
    return res.status(500).json({ msg: "Checkout failed. Please try again." });
  }
});

router.get("/history", auth, async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user.id }).sort({ createdAt: -1 });
    return res.json({ orders });
  } catch (err) {
    console.error(err.message);
    return res.status(500).json({ msg: "Unable to fetch order history." });
  }
});

router.get("/:orderId", auth, async (req, res) => {
  try {
    const order = await Order.findOne({ orderId: req.params.orderId, user: req.user.id });

    if (!order) {
      return res.status(404).json({ msg: "Order not found." });
    }

    const status = getLiveStatus(order);
    if (status !== order.status) {
      order.status = status;
      await order.save();
    }

    return res.json({
      order: {
        orderId: order.orderId,
        status: order.status,
        itemCount: order.itemCount,
        totalAmount: order.totalAmount,
        estimatedDeliveryTimeMinutes: order.estimatedDeliveryTimeMinutes,
        totalDeliveryTimeSeconds: order.totalDeliveryTimeSeconds,
        totalFulfilmentTimeSeconds: order.totalFulfilmentTimeSeconds,
        userLocation: order.userLocation,
        nearestWarehouse: order.nearestWarehouse,
        nearestHotspot: order.nearestHotspot,
        distances: order.distances,
        delays: order.delays,
        createdAt: order.createdAt,
        items: order.items,
        lifecycle: order.lifecycle,
      },
    });
  } catch (err) {
    console.error(err.message);
    return res.status(500).json({ msg: "Unable to load order details right now." });
  }
});

module.exports = router;
