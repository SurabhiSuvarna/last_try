import type { AppRole } from "@/types/roles";

/**
 * Route constants (centralized paths)
 */

export const ROUTES = {
  SIGNIN: "/signin",
  SIGNUP: "/signup",
  LANDING: "/",
  VERIFY: "/verify",
  CERTIFICATE_DETAILS: "/certificates/:id",
  DASHBOARD: "/dashboard",
  ISSUER_CREATE: "/issuer/create",
  ISSUER_UPLOAD: "/issuer/upload",
  HOLDER_CERTIFICATES: "/holder/certificates",
  ADMIN: "/admin",
  SETTINGS: "/settings",
  ORG_DOC_REQUESTS: "/org/doc-requests",
  ORG_DOC_REQUESTS_AGENT: "/org/doc-requests/agent",
  USER_DIRECT_DOC_SHARE: "/doc-requests/share",

  // ✅ NEW
  ESCALATION_QUEUE: "/escalations",
};

export type LayoutKind = "public" | "dashboard" | "minimal";

export type AppRouteMeta = {
  id: string;
  path: string;
  label: string;
  layout: LayoutKind;
  isProtected: boolean;
  roles?: AppRole[];
  showInSidebar?: boolean;
};

/**
 * App Route Map
 */

export const APP_ROUTE_MAP: AppRouteMeta[] = [
  {
    id: "signin",
    path: ROUTES.SIGNIN,
    label: "Sign In",
    layout: "public",
    isProtected: false,
  },

  {
    id: "signup",
    path: ROUTES.SIGNUP,
    label: "Sign Up",
    layout: "public",
    isProtected: false,
  },

  {
    id: "landing",
    path: ROUTES.LANDING,
    label: "Landing",
    layout: "public",
    isProtected: false,
  },

  {
    id: "verify",
    path: ROUTES.VERIFY,
    label: "Verify",
    layout: "dashboard",
    isProtected: true,
    roles: ["ISSUER", "VERIFIER", "HOLDER", "ADMIN"],
    showInSidebar: true,
  },

  {
    id: "certificate-details",
    path: ROUTES.CERTIFICATE_DETAILS,
    label: "Certificate",
    layout: "minimal",
    isProtected: false,
  },

  {
    id: "dashboard",
    path: ROUTES.DASHBOARD,
    label: "Dashboard",
    layout: "dashboard",
    isProtected: true,
    roles: ["ISSUER", "VERIFIER", "HOLDER", "ADMIN"],
    showInSidebar: true,
  },

  {
    id: "issuer-create",
    path: ROUTES.ISSUER_CREATE,
    label: "Create Certificate",
    layout: "dashboard",
    isProtected: true,
    roles: ["ISSUER", "ADMIN"],
    showInSidebar: true,
  },

  {
    id: "issuer-upload",
    path: ROUTES.ISSUER_UPLOAD,
    label: "Upload Certificate",
    layout: "dashboard",
    isProtected: true,
    roles: ["ISSUER", "ADMIN"],
    showInSidebar: true,
  },

  {
    id: "holder-certificates",
    path: ROUTES.HOLDER_CERTIFICATES,
    label: "My Certificates",
    layout: "dashboard",
    isProtected: true,
    roles: ["HOLDER", "ADMIN"],
    showInSidebar: true,
  },

  {
    id: "admin",
    path: ROUTES.ADMIN,
    label: "Admin",
    layout: "dashboard",
    isProtected: true,
    roles: ["ADMIN"],
    showInSidebar: true,
  },

  /**
   * ✅ NEW Escalation Queue Page
   */

  {
    id: "escalation-queue",
    path: ROUTES.ESCALATION_QUEUE,
// In APP_ROUTE_MAP, find the escalation-queue entry and change:
label: "Review Requests",  // was "Escalation Queue"
    layout: "dashboard",
    isProtected: true,
    roles: ["ADMIN", "VERIFIER", "ORGANIZATION"],
    showInSidebar: true,
  },

  {
    id: "settings",
    path: ROUTES.SETTINGS,
    label: "Settings",
    layout: "dashboard",
    isProtected: true,
    roles: ["ISSUER", "VERIFIER", "HOLDER", "ADMIN"],
    showInSidebar: true,
  },

  {
    id: "org-doc-requests",
    path: ROUTES.ORG_DOC_REQUESTS,
    label: "Document Requests",
    layout: "dashboard",
    isProtected: true,
    roles: ["ISSUER", "ORGANIZATION", "ADMIN"],
    showInSidebar: true,
  },

  {
    id: "org-doc-requests-agent",
    path: ROUTES.ORG_DOC_REQUESTS_AGENT,
    label: "AI Request Agent",
    layout: "dashboard",
    isProtected: true,
    roles: ["ISSUER", "ORGANIZATION", "ADMIN"],
    showInSidebar: true,
  },

  {
    id: "user-direct-doc-share",
    path: ROUTES.USER_DIRECT_DOC_SHARE,
    label: "Direct Share",
    layout: "dashboard",
    isProtected: true,
    roles: ["HOLDER", "VERIFIER", "ADMIN"],
    showInSidebar: true,
  },
];

/**
 * Sidebar filter helper
 */

export function getSidebarRoutes(role: AppRole | null): AppRouteMeta[] {
  return APP_ROUTE_MAP.filter((route) => {
    if (!route.showInSidebar) return false;

    if (!route.roles || route.roles.length === 0) return true;

    if (!role) return false;

    return route.roles.includes(role);
  });
}