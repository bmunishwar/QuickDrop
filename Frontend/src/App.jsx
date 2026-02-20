import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Link, Navigate, useNavigate } from "react-router-dom";
import SignIn from "./components/SignIn";
import SignUp from "./components/SignUp";
import HomePage from "./components/HomePage";
import "./App.css";

const API_BASE = "http://localhost:5000";

function ProtectedRoute({ isLoading, isAuthenticated, children }) {
  if (isLoading) {
    return (
      <div className="page-shell">
        <div className="card auth-card">
          <h2>Checking session</h2>
          <p className="status status-info">Please wait while we restore your account.</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

function NavBar({ isAuthenticated, userName, onLogout }) {
  const navigate = useNavigate();

  const logout = () => {
    onLogout();
    navigate("/login");
  };

  return (
    <header className="nav">
      <div className="container nav-inner">
        <Link className="brand" to="/">
          QuickDrop
        </Link>
        <div className="spacer" />
        {isAuthenticated ? (
          <p className="nav-user">Hi, {userName || "User"}</p>
        ) : null}

        {!isAuthenticated ? (
          <Link className="btn btn-ghost" to="/login">
            Sign In
          </Link>
        ) : (
          <button className="btn btn-danger" onClick={logout}>
            Sign Out
          </button>
        )}
      </div>
    </header>
  );
}

function AppContent() {
  const [auth, setAuth] = useState({
    isLoading: true,
    isAuthenticated: false,
    user: null,
  });
  const [banner, setBanner] = useState("");

  useEffect(() => {
    const restoreSession = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        setAuth({ isLoading: false, isAuthenticated: false, user: null });
        return;
      }

      try {
        const res = await fetch(`${API_BASE}/api/auth/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!res.ok) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          setAuth({ isLoading: false, isAuthenticated: false, user: null });
          setBanner("Session expired. Please sign in again.");
          return;
        }

        const user = await res.json();
        localStorage.setItem("user", JSON.stringify(user));
        setAuth({ isLoading: false, isAuthenticated: true, user });
        setBanner("Session restored.");
      } catch {
        setAuth({ isLoading: false, isAuthenticated: false, user: null });
        setBanner("Unable to verify session. Please sign in.");
      }
    };

    restoreSession();
  }, []);

  useEffect(() => {
    if (!banner) return undefined;
    const timer = setTimeout(() => setBanner(""), 3500);
    return () => clearTimeout(timer);
  }, [banner]);

  const handleAuthSuccess = (token, user) => {
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(user));
    setAuth({ isLoading: false, isAuthenticated: true, user });
    setBanner("Signed in successfully.");
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setAuth({ isLoading: false, isAuthenticated: false, user: null });
    setBanner("You have signed out.");
  };

  return (
    <>
      <NavBar
        isAuthenticated={auth.isAuthenticated}
        userName={auth.user?.name}
        onLogout={handleLogout}
      />
      {banner ? (
        <div className="container">
          <div className="status-banner">{banner}</div>
        </div>
      ) : null}
      <div className="container app-main">
        <Routes>
          <Route
            path="/"
            element={
              <ProtectedRoute isLoading={auth.isLoading} isAuthenticated={auth.isAuthenticated}>
                <HomePage user={auth.user} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/login"
            element={
              auth.isAuthenticated ? <Navigate to="/" replace /> : <SignIn onAuthSuccess={handleAuthSuccess} />
            }
          />
          <Route
            path="/signup"
            element={auth.isAuthenticated ? <Navigate to="/" replace /> : <SignUp />}
          />
          <Route path="*" element={<Navigate to={auth.isAuthenticated ? "/" : "/login"} replace />} />
        </Routes>
      </div>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
