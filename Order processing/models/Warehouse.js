const mongoose = require("mongoose");

const WarehouseSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    location: {
      x: { type: Number, required: true },
      y: { type: Number, required: true },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Warehouse", WarehouseSchema);
