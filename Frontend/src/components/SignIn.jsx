import { useEffect, useState } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";

export default function SignIn({ onAuthSuccess }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (location.state?.message) {
      setMsg({ type: "success", text: location.state.message });
      navigate(location.pathname, { replace: true });
    }
  }, [location.pathname, location.state, navigate]);

  const onSubmit = async (e) => {
    e.preventDefault();

    if (!email.trim() || !password.trim()) {
      setMsg({ type: "error", text: "Email and password are required." });
      return;
    }

    setIsSubmitting(true);
    setMsg({ type: "info", text: "Signing in..." });

    try {
      const res = await fetch("http://localhost:5000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setMsg({ type: "error", text: data.msg || "Login failed. Check email and password." });
        return;
      }

      onAuthSuccess(data.token, data.user);
      setMsg({ type: "success", text: "Login successful. Redirecting..." });
      navigate("/");
    } catch {
      setMsg({ type: "error", text: "Unable to connect. Please try again." });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="page-shell">
      <section className="card auth-card">
        <h2>Sign In</h2>
        <p className="subtext">Access your quick commerce dashboard.</p>

        <form className="auth-form" onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="signin-email">Email</label>
            <input
              id="signin-email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
            />
          </div>

          <div className="field">
            <label htmlFor="signin-password">Password</label>
            <input
              id="signin-password"
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
            />
          </div>

          <button className="btn btn-primary" type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Signing in..." : "Sign In"}
          </button>
        </form>

        {msg.text ? <p className={`status status-${msg.type || "info"}`}>{msg.text}</p> : null}

        <p className="switch-link">
          New user? <Link className="link" to="/signup">Create account</Link>
        </p>
      </section>
    </div>
  );
}
