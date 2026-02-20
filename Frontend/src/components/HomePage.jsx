export default function HomePage({ user }) {
  return (
    <div className="page-shell">
      <section className="card home-card">
        <p className="pill">Authenticated</p>
        <h1>Welcome to QuickDrop</h1>
        <p className="subtext">
          You are signed in as <strong>{user?.name || "User"}</strong> ({user?.email || "email unavailable"}).
        </p>
        <p className="subtext">
          Session persistence is active. Refresh the page and you will stay logged in while the JWT is valid.
        </p>
      </section>
    </div>
  );
}
