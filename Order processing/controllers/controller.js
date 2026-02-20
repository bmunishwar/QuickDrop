const Warehouse = require("../models/Warehouse");
const Hotspot = require("../models/Hotspot");
const {
  euclideanDistance,
  findNearestWarehouse,
  findNearestHotspot,
  calculatePickingDelaySeconds,
  calculateDeliveryDelaySeconds,
  sleep,
} = require("../utils/utils");

const defaultWarehouses = [
  { name: "Warehouse North", location: { x: 5, y: 16 } },
  { name: "Warehouse Central", location: { x: 24, y: 21 } },
  { name: "Warehouse South", location: { x: 38, y: 9 } },
];

const defaultHotspots = [
  { name: "North Hub A", warehouseName: "Warehouse North", location: { x: 8, y: 12 } },
  { name: "North Hub B", warehouseName: "Warehouse North", location: { x: 3, y: 22 } },
  { name: "Central Hub A", warehouseName: "Warehouse Central", location: { x: 19, y: 24 } },
  { name: "Central Hub B", warehouseName: "Warehouse Central", location: { x: 28, y: 27 } },
  { name: "South Hub A", warehouseName: "Warehouse South", location: { x: 41, y: 12 } },
  { name: "South Hub B", warehouseName: "Warehouse South", location: { x: 34, y: 4 } },
];

const ensureStaticData = async () => {
  const warehouseCount = await Warehouse.estimatedDocumentCount();
  if (warehouseCount === 0) {
    await Warehouse.insertMany(defaultWarehouses);
  }

  const hotspotsCount = await Hotspot.estimatedDocumentCount();
  if (hotspotsCount === 0) {
    const warehouses = await Warehouse.find();
    const mapByName = new Map(warehouses.map((w) => [w.name, w._id]));

    const payload = defaultHotspots
      .map((h) => ({
        name: h.name,
        warehouse: mapByName.get(h.warehouseName),
        location: h.location,
      }))
      .filter((h) => h.warehouse);

    if (payload.length > 0) {
      await Hotspot.insertMany(payload);
    }
  }
};

const validateCoordinates = (location) => {
  if (!location || typeof location !== "object") return false;
  const x = Number(location.x);
  const y = Number(location.y);
  return Number.isFinite(x) && Number.isFinite(y);
};

const processOrder = async (req, res) => {
  try {
    const { userLocation, items = [] } = req.body;

    if (!validateCoordinates(userLocation)) {
      return res.status(400).json({ msg: "Provide valid user location coordinates (x, y)." });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ msg: "At least one item is required for processing." });
    }

    const totalQuantity = items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
    if (totalQuantity <= 0) {
      return res.status(400).json({ msg: "Total quantity should be greater than zero." });
    }

    await ensureStaticData();

    const warehouses = await Warehouse.find();
    if (warehouses.length === 0) {
      return res.status(500).json({ msg: "No warehouses available." });
    }

    const { nearest: nearestWarehouse } = findNearestWarehouse(userLocation, warehouses);
    const warehouseHotspots = await Hotspot.find({ warehouse: nearestWarehouse._id });

    if (warehouseHotspots.length === 0) {
      return res.status(500).json({ msg: "No hotspots available for nearest warehouse." });
    }

    const { nearest: nearestHotspot } = findNearestHotspot(nearestWarehouse, warehouseHotspots);

    const distanceWarehouseToUser = Number(
      euclideanDistance(nearestWarehouse.location, userLocation).toFixed(2)
    );
    const distanceHotspotToWarehouse = Number(
      euclideanDistance(nearestHotspot.location, nearestWarehouse.location).toFixed(2)
    );

    const pickingDelaySeconds = calculatePickingDelaySeconds(totalQuantity);
    const deliveryDelaySeconds = calculateDeliveryDelaySeconds(
      distanceHotspotToWarehouse,
      distanceWarehouseToUser
    );

    // Delivery person's travel time is the sum of hotspot->warehouse and warehouse->user distance.
    const totalDeliveryTimeSeconds = Math.round(
      (distanceHotspotToWarehouse + distanceWarehouseToUser) * 60
    );
    const totalFulfilmentTimeSeconds = pickingDelaySeconds + deliveryDelaySeconds;

    const simulationScaleMs = 6;
    await sleep(pickingDelaySeconds * simulationScaleMs);
    await sleep(deliveryDelaySeconds * simulationScaleMs);

    const placedAt = new Date();
    const packedAt = new Date(placedAt.getTime() + pickingDelaySeconds * 1000);
    const outForDeliveryAt = packedAt;
    const deliveredAt = new Date(outForDeliveryAt.getTime() + deliveryDelaySeconds * 1000);

    return res.json({
      nearestWarehouse: {
        id: nearestWarehouse.id,
        name: nearestWarehouse.name,
        location: nearestWarehouse.location,
      },
      nearestHotspot: {
        id: nearestHotspot.id,
        name: nearestHotspot.name,
        location: nearestHotspot.location,
      },
      distances: {
        hotspotToWarehouse: distanceHotspotToWarehouse,
        warehouseToUser: distanceWarehouseToUser,
      },
      delays: {
        pickingDelaySeconds,
        deliveryDelaySeconds,
      },
      totalDeliveryTimeSeconds,
      totalFulfilmentTimeSeconds,
      lifecycle: {
        placedAt,
        packedAt,
        outForDeliveryAt,
        deliveredAt,
      },
    });
  } catch (err) {
    console.error(err.message);
    return res.status(500).json({ msg: "Order processing failed." });
  }
};

module.exports = {
  processOrder,
};
