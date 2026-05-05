import { Link, Outlet } from "react-router-dom";

export default function MinimalLayout() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/70 bg-background/95">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 text-sm">
          <Link to="/" className="font-medium">
            Certisure
          </Link>
          <nav className="flex items-center gap-4">
            <Link to="/postings" className="text-muted-foreground hover:text-foreground">
              Job Postings
            </Link>
            <Link to="/signin" className="text-muted-foreground hover:text-foreground">
              Dashboard Login
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
