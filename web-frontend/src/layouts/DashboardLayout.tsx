import { useEffect, useState } from "react";
import { Link, Outlet, useNavigate } from "react-router-dom";
import { Header, NavItem } from "@/components/ui/header-2";
import CommandPalette from "@/components/navigation/CommandPalette";
import { getSidebarRoutes } from "@/routes/route-map";
import { useAuthSession } from "@/features/auth/hooks/useAuthSession";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { API_BASE_URL } from "@/lib/apiConfig";
import { getAuthTokenFromStorage } from "@/services/sessionStorage";

export default function DashboardLayout() {
  const { role } = useAuthSession();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const routes = getSidebarRoutes(role);
  const [reviewCount, setReviewCount] = useState(0);

  useEffect(() => {
    const token = getAuthTokenFromStorage() ?? '';
    fetch(`${API_BASE_URL}/verification-agent/escalations/count`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((d) => setReviewCount(d.count ?? 0))
      .catch(() => {});
  }, []);

  const groupMapping: Record<string, string> = {
    "Create Certificate": "Certificates",
    "Upload Certificate": "Certificates",
    "My Certificates": "Certificates",
    "Document Requests": "Requests",
    "AI Request Agent": "Requests",
    "Direct Share": "Requests",
  };

  const groups: Record<string, { label: string; href: string }[]> = {};
  const headerLinks: NavItem[] = [];

  routes.forEach((route) => {
    const groupName = groupMapping[route.label];
    const label =
      route.label === "Review Requests" && reviewCount > 0
        ? `Review Requests (${reviewCount})`
        : route.label;

    if (groupName) {
      if (!groups[groupName]) groups[groupName] = [];
      groups[groupName].push({ label, href: route.path });
    } else {
      headerLinks.push({ label, href: route.path });
    }
  });

  Object.keys(groups).forEach((groupName) => {
    headerLinks.push({
      label: groupName,
      children: groups[groupName],
    });
  });

  headerLinks.sort((a, b) => {
    if (a.label === "Dashboard") return -1;
    if (b.label === "Dashboard") return 1;
    if (a.label === "Settings") return 1;
    if (b.label === "Settings") return -1;
    return 0;
  });

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-background flex flex-col relative overflow-hidden">
      <div className="absolute top-0 left-0 w-[50%] h-[50%] bg-primary/5 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[50%] h-[50%] bg-pending/5 blur-[120px] rounded-full pointer-events-none" />
      <div className="fixed inset-0 bg-[linear-gradient(to_right,#8080800a_1px,transparent_1px),linear-gradient(to_bottom,#8080800a_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none" />

      <div className="relative z-50">
        <Header
          links={headerLinks}
          actionButtons={
            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              className="bg-background/50 backdrop-blur-md"
            >
              Logout
            </Button>
          }
        />
      </div>

      <main className="flex-1 w-full max-w-7xl mx-auto p-4 md:p-8 relative z-10 animate-fade-in">
        <Outlet />
      </main>

      <CommandPalette />
    </div>
  );
}