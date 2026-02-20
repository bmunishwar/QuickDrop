const mongoose = require("mongoose");

const HotspotSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    warehouse: { type: mongoose.Schema.Types.ObjectId, ref: "Warehouse", required: true },
    location: {
      x: { type: Number, required: true },
      y: { type: Number, required: true },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Hotspot", HotspotSchema);
