const mongoose = require("mongoose");

const OrderItemSchema = new mongoose.Schema(
  {
    itemId: { type: mongoose.Schema.Types.ObjectId, ref: "Item", required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const OrderSchema = new mongoose.Schema(
  {
    orderId: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    items: { type: [OrderItemSchema], default: [] },
    itemCount: { type: Number, required: true, min: 1 },
    totalAmount: { type: Number, required: true, min: 0 },
    userLocation: {
      x: { type: Number, required: true },
      y: { type: Number, required: true },
    },
    nearestWarehouse: {
      id: { type: String, required: true },
      name: { type: String, required: true },
      location: {
        x: { type: Number, required: true },
        y: { type: Number, required: true },
      },
    },
    nearestHotspot: {
      id: { type: String, required: true },
      name: { type: String, required: true },
      location: {
        x: { type: Number, required: true },
        y: { type: Number, required: true },
      },
    },
    distances: {
      hotspotToWarehouse: { type: Number, required: true },
      warehouseToUser: { type: Number, required: true },
    },
    delays: {
      pickingDelaySeconds: { type: Number, required: true },
      deliveryDelaySeconds: { type: Number, required: true },
    },
    totalDeliveryTimeSeconds: { type: Number, required: true, min: 1 },
    totalFulfilmentTimeSeconds: { type: Number, required: true, min: 1 },
    status: { type: String, default: "PLACED" },
    estimatedDeliveryTimeMinutes: { type: Number, required: true, min: 1 },
    lifecycle: {
      placedAt: { type: Date, required: true },
      packedAt: { type: Date, required: true },
      outForDeliveryAt: { type: Date, required: true },
      deliveredAt: { type: Date, required: true },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", OrderSchema);
