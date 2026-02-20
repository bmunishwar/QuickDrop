import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";

const API_BASE = "http://localhost:5000";

const STAGES = [
  { key: "PLACED", label: "Order Placed", lifecycleKey: "placedAt" },
  { key: "PACKED", label: "Packed", lifecycleKey: "packedAt" },
  { key: "OUT_FOR_DELIVERY", label: "Out for Delivery", lifecycleKey: "outForDeliveryAt" },
  { key: "DELIVERED", label: "Delivered", lifecycleKey: "deliveredAt" },
];

const formatDateTime = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  return date.toLocaleString();
};

export default function OrderConfirmation() {
  const { orderId } = useParams();
  const [order, setOrder] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [msg, setMsg] = useState({ type: "", text: "" });

  useEffect(() => {
    const loadOrder = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        setMsg({ type: "error", text: "Session expired. Please sign in again." });
        setIsLoading(false);
        return;
      }

      setMsg({ type: "info", text: "Loading your order details..." });

      try {
        const res = await fetch(`${API_BASE}/api/orders/${orderId}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await res.json();

        if (!res.ok) {
          setMsg({ type: "error", text: data.msg || "Unable to load order details." });
          setIsLoading(false);
          return;
        }

        setOrder(data.order);
        setMsg({ type: "success", text: "Order details loaded." });
      } catch {
        setMsg({ type: "error", text: "Unable to connect. Please try again." });
      } finally {
        setIsLoading(false);
      }
    };

    loadOrder();
  }, [orderId]);

  const stageStates = useMemo(() => {
    if (!order) return [];

    const activeIndex = STAGES.findIndex((stage) => stage.key === order.status);

    return STAGES.map((stage, index) => ({
      ...stage,
      state: index < activeIndex ? "done" : index === activeIndex ? "active" : "pending",
      time: order.lifecycle?.[stage.lifecycleKey],
    }));
  }, [order]);

  return (
    <div className="page-stack">
      <section className="card order-card">
        <div className="cart-header">
          <h2>Order Confirmation</h2>
          <Link className="link" to="/">
            Back to home
          </Link>
        </div>

        {msg.text ? <p className={`status status-${msg.type || "info"}`}>{msg.text}</p> : null}

        {isLoading || !order ? null : (
          <>
            <div className="order-headline">
              <p>
                Order ID: <strong>{order.orderId}</strong>
              </p>
              <p>
                Status: <strong>{order.status.replaceAll("_", " ")}</strong>
              </p>
              <p>
                Items Delivered: <strong>{order.itemCount}</strong>
              </p>
              <p>
                Total Amount: <strong>Rs. {order.totalAmount.toFixed(2)}</strong>
              </p>
              <p>
                Estimated Delivery Time: <strong>{order.estimatedDeliveryTimeMinutes} minutes</strong>
              </p>
              <p>
                Delivery Rider Time: <strong>{order.totalDeliveryTimeSeconds} sec</strong>
              </p>
            </div>

            <div className="logistics-grid">
              <article className="mini-card">
                <h3>Nearest Warehouse</h3>
                <p>{order.nearestWarehouse?.name}</p>
                <p className="subtext">
                  ({order.nearestWarehouse?.location?.x}, {order.nearestWarehouse?.location?.y})
                </p>
              </article>
              <article className="mini-card">
                <h3>Nearest Hotspot</h3>
                <p>{order.nearestHotspot?.name}</p>
                <p className="subtext">
                  ({order.nearestHotspot?.location?.x}, {order.nearestHotspot?.location?.y})
                </p>
              </article>
              <article className="mini-card">
                <h3>Distance Stats</h3>
                <p className="subtext">
                  Hotspot to Warehouse: {order.distances?.hotspotToWarehouse}
                </p>
                <p className="subtext">
                  Warehouse to You: {order.distances?.warehouseToUser}
                </p>
              </article>
              <article className="mini-card">
                <h3>Delay Stats</h3>
                <p className="subtext">Picking: {order.delays?.pickingDelaySeconds} sec</p>
                <p className="subtext">Delivery: {order.delays?.deliveryDelaySeconds} sec</p>
              </article>
            </div>

            <div className="timeline">
              {stageStates.map((stage) => (
                <div key={stage.key} className={`timeline-item timeline-${stage.state}`}>
                  <div className="timeline-dot" />
                  <div>
                    <p className="timeline-label">{stage.label}</p>
                    <p className="subtext">{formatDateTime(stage.time)}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="ordered-items">
              <h3>Products Purchased</h3>
              <div className="cart-items">
                {order.items.map((item) => (
                  <article key={item.itemId} className="cart-item-row">
                    <div className="cart-item-info">
                      <p className="cart-item-name">{item.name}</p>
                      <p className="subtext">Rs. {item.price} x {item.quantity}</p>
                    </div>
                    <div className="cart-item-actions">
                      <p className="line-total">Rs. {item.lineTotal.toFixed(2)}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
