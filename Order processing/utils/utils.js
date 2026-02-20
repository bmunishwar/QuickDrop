const euclideanDistance = (from, to) => {
  const dx = Number(from.x) - Number(to.x);
  const dy = Number(from.y) - Number(to.y);
  return Math.sqrt(dx * dx + dy * dy);
};

const findNearestWarehouse = (userLocation, warehouses) => {
  let nearest = null;
  let minDistance = Number.POSITIVE_INFINITY;

  for (const warehouse of warehouses) {
    const distance = euclideanDistance(userLocation, warehouse.location);
    if (distance < minDistance) {
      minDistance = distance;
      nearest = warehouse;
    }
  }

  return { nearest, distance: minDistance };
};

const findNearestHotspot = (warehouse, hotspots) => {
  let nearest = null;
  let minDistance = Number.POSITIVE_INFINITY;

  for (const hotspot of hotspots) {
    const distance = euclideanDistance(hotspot.location, warehouse.location);
    if (distance < minDistance) {
      minDistance = distance;
      nearest = hotspot;
    }
  }

  return { nearest, distance: minDistance };
};

const calculatePickingDelaySeconds = (totalQuantity) => {
  const quantity = Math.max(1, Number(totalQuantity) || 1);
  return 40 + quantity * 22;
};

const calculateDeliveryDelaySeconds = (distanceHotspotToWarehouse, distanceWarehouseToUser) => {
  const totalDistance = distanceHotspotToWarehouse + distanceWarehouseToUser;
  return Math.max(120, Math.round(totalDistance * 75));
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

module.exports = {
  euclideanDistance,
  findNearestWarehouse,
  findNearestHotspot,
  calculatePickingDelaySeconds,
  calculateDeliveryDelaySeconds,
  sleep,
};
