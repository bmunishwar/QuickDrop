import { useEffect, useMemo, useState } from "react";

const API_BASE = "http://localhost:5000";
const FALLBACK_IMAGE = "/product-placeholder.svg";

const resolveImage = (imageUrl) => (imageUrl && String(imageUrl).trim() ? imageUrl : FALLBACK_IMAGE);

export default function HomePage({ user, onAddToCart, cartCount }) {
  const [products, setProducts] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [recommendationSource, setRecommendationSource] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isRecoLoading, setIsRecoLoading] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

  useEffect(() => {
    const fetchProducts = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        setMsg({ type: "error", text: "Session not found. Please sign in again." });
        setIsLoading(false);
        return;
      }

      setMsg({ type: "info", text: "Loading products..." });
      try {
        const res = await fetch(`${API_BASE}/api/orders/products`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await res.json();

        if (!res.ok) {
          setMsg({ type: "error", text: data.msg || "Unable to load products." });
          setIsLoading(false);
          return;
        }

        const items = Array.isArray(data.items) ? data.items : [];
        setProducts(items);
        setMsg({ type: "success", text: "Products loaded." });
      } catch {
        setMsg({ type: "error", text: "Unable to connect. Please try again." });
      } finally {
        setIsLoading(false);
      }
    };

    fetchProducts();
  }, []);

  useEffect(() => {
    const fetchRecommendations = async () => {
      if (products.length === 0) return;

      const token = localStorage.getItem("token");
      if (!token) return;

      setIsRecoLoading(true);

      try {
        const orderHistoryResponse = await fetch(`${API_BASE}/api/orders/history`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const historyData = await orderHistoryResponse.json();
        const orderHistory = orderHistoryResponse.ok && Array.isArray(historyData.orders)
          ? historyData.orders
          : [];

        const recommendationResponse = await fetch(`${API_BASE}/api/recommendations`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            availableProducts: products,
            orderHistory,
          }),
        });

        const recommendationData = await recommendationResponse.json();
        if (!recommendationResponse.ok) {
          return;
        }

        setRecommendations(
          Array.isArray(recommendationData.recommendations) ? recommendationData.recommendations : []
        );
        setRecommendationSource(recommendationData.source || "fallback");
      } catch {
        // Keep homepage functional even if recommendation service fails.
      } finally {
        setIsRecoLoading(false);
      }
    };

    fetchRecommendations();
  }, [products]);

  const recommendationLabel = useMemo(() => {
    if (!recommendationSource) return "Personalized Picks";
    return recommendationSource === "llm" ? "AI Personalized Picks" : "Smart Personalized Picks";
  }, [recommendationSource]);

  return (
    <div className="page-stack">
      <section className="card home-card">
        <p className="pill">Authenticated</p>
        <h1>Welcome to QuickDrop</h1>
        <p className="subtext">
          You are signed in as <strong>{user?.name || "User"}</strong> ({user?.email || "email unavailable"}).
        </p>
        <p className="subtext">
          Cart ready with <strong>{cartCount}</strong> item(s). Add products below and open cart to checkout.
        </p>
      </section>

      <section className="card recommendation-section">
        <div className="recommendation-head">
          <h2>{recommendationLabel}</h2>
          {isRecoLoading ? <p className="subtext">Refreshing suggestions...</p> : null}
        </div>

        {recommendations.length === 0 ? (
          <p className="subtext">Place a few orders to improve your personalized recommendations.</p>
        ) : (
          <div className="recommendation-carousel">
            {recommendations.map((product) => (
              <article key={`rec-${product._id}`} className="recommendation-card">
                <img
                  className="recommendation-image"
                  src={resolveImage(product.imageUrl)}
                  alt={product.name}
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = FALLBACK_IMAGE;
                  }}
                />
                <div className="recommendation-body">
                  <p className="product-category">{product.category}</p>
                  <h3>{product.name}</h3>
                  <p className="price">Rs. {product.price}</p>
                  <button className="btn btn-primary" onClick={() => onAddToCart(product)}>
                    Add to cart
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {msg.text ? <p className={`status status-${msg.type || "info"}`}>{msg.text}</p> : null}

      <section className="product-grid">
        {isLoading
          ? null
          : products.map((product) => (
              <article key={product._id} className="card product-card">
                <div className="product-image-wrap">
                  <img
                    className="product-image"
                    src={resolveImage(product.imageUrl)}
                    alt={product.name}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = FALLBACK_IMAGE;
                    }}
                  />
                </div>
                <div className="product-body">
                  <p className="product-category">{product.category}</p>
                  <h3>{product.name}</h3>
                  <p className="product-desc">{product.description}</p>
                  <div className="product-meta">
                    <span className="price">Rs. {product.price}</span>
                    <span className="stock">Stock: {product.stock}</span>
                  </div>
                  <button className="btn btn-primary" onClick={() => onAddToCart(product)}>
                    Add to cart
                  </button>
                </div>
              </article>
            ))}
      </section>
    </div>
  );
}
