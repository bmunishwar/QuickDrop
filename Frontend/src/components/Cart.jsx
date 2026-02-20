import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const API_BASE = "http://localhost:5000";

export default function Cart({ cartItems, onIncrement, onDecrement, onRemove, onCheckoutSuccess }) {
  const navigate = useNavigate();
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [userLocation, setUserLocation] = useState({ x: "", y: "" });

  const summary = useMemo(() => {
    const itemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
    const total = cartItems.reduce((sum, item) => sum + item.quantity * item.price, 0);
    return {
      itemCount,
      total: Number(total.toFixed(2)),
    };
  }, [cartItems]);

  const handleCheckout = async () => {
    if (cartItems.length === 0) {
      setMsg({ type: "error", text: "Your cart is empty. Add items before checkout." });
      return;
    }

    const parsedX = Number(userLocation.x);
    const parsedY = Number(userLocation.y);
    if (!Number.isFinite(parsedX) || !Number.isFinite(parsedY)) {
      setMsg({ type: "error", text: "Enter valid numeric coordinates (x, y)." });
      return;
    }

    const token = localStorage.getItem("token");
    if (!token) {
      setMsg({ type: "error", text: "Session expired. Please sign in again." });
      return;
    }

    setIsSubmitting(true);
    setMsg({ type: "info", text: "Placing your order..." });

    try {
      const res = await fetch(`${API_BASE}/api/orders/checkout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          cartItems: cartItems.map((item) => ({
            itemId: item.itemId,
            quantity: item.quantity,
          })),
          userLocation: {
            x: parsedX,
            y: parsedY,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "error", text: data.msg || "Checkout failed. Please try again." });
        return;
      }

      onCheckoutSuccess(data.order);
      setMsg({
        type: "success",
        text: `Order ${data.order.orderId} placed successfully.`,
      });
      navigate(`/order/${data.order.orderId}`);
    } catch {
      setMsg({ type: "error", text: "Unable to connect. Please try again." });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="page-stack">
      <section className="card cart-card">
        <div className="cart-header">
          <h2>Your Cart</h2>
          <Link className="link" to="/">
            Continue shopping
          </Link>
        </div>

        {cartItems.length === 0 ? (
          <p className="subtext">Your cart is empty. Add products from the home page.</p>
        ) : (
          <div className="cart-items">
            {cartItems.map((item) => (
              <article key={item.itemId} className="cart-item-row">
                <div className="cart-item-info">
                  <p className="cart-item-name">{item.name}</p>
                  <p className="subtext">Rs. {item.price} each</p>
                </div>

                <div className="qty-controls">
                  <button className="btn qty-btn" onClick={() => onDecrement(item.itemId)}>
                    -
                  </button>
                  <span>{item.quantity}</span>
                  <button className="btn qty-btn" onClick={() => onIncrement(item.itemId)}>
                    +
                  </button>
                </div>

                <div className="cart-item-actions">
                  <p className="line-total">Rs. {(item.price * item.quantity).toFixed(2)}</p>
                  <button className="link-btn" onClick={() => onRemove(item.itemId)}>
                    Remove
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="location-card">
          <h3>Delivery Coordinates</h3>
          <p className="subtext">
            Enter your location as x-y coordinates to find nearest warehouse and hotspot.
          </p>
          <div className="location-grid">
            <div className="field">
              <label htmlFor="coord-x">X coordinate</label>
              <input
                id="coord-x"
                className="input"
                value={userLocation.x}
                onChange={(e) => setUserLocation((prev) => ({ ...prev, x: e.target.value }))}
                placeholder="e.g. 12"
              />
            </div>
            <div className="field">
              <label htmlFor="coord-y">Y coordinate</label>
              <input
                id="coord-y"
                className="input"
                value={userLocation.y}
                onChange={(e) => setUserLocation((prev) => ({ ...prev, y: e.target.value }))}
                placeholder="e.g. 27"
              />
            </div>
          </div>
        </div>

        <div className="cart-summary">
          <p>
            Items: <strong>{summary.itemCount}</strong>
          </p>
          <p>
            Total: <strong>Rs. {summary.total.toFixed(2)}</strong>
          </p>
          <button className="btn btn-primary" disabled={isSubmitting || cartItems.length === 0} onClick={handleCheckout}>
            {isSubmitting ? "Processing..." : "Checkout"}
          </button>
        </div>

        {msg.text ? <p className={`status status-${msg.type || "info"}`}>{msg.text}</p> : null}
      </section>
    </div>
  );
}
