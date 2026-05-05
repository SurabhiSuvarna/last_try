import { lazy, Suspense } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useParams,
} from "react-router-dom";

import PublicLayout from "@/layouts/PublicLayout";
import MinimalLayout from "@/layouts/MinimalLayout";
import DashboardLayout from "@/layouts/DashboardLayout";
import BlankLayout from "@/layouts/BlankLayout";

import ProtectedRoute from "@/routes/ProtectedRoute";
import RoleGuard from "@/routes/RoleGuard";

import { PageSkeleton } from "@/components/feedback/PageSkeleton";
import { WalletErrorBoundary } from "@/features/wallet/components/WalletErrorBoundary";
import EscalationQueuePage from '@/features/verification/pages/EscalationQueuePage';

/* ─────────────────────────────────────────────
   Lazy Pages
───────────────────────────────────────────── */

const LandingPage = lazy(() => import("@/pages/Landing"));
const SignInPage = lazy(() => import("@/pages/SignIn"));
const SignUpPage = lazy(() => import("@/pages/SignUp"));

const ForbiddenPage = lazy(
  () => import("@/features/auth/pages/ForbiddenPage")
);

const DashboardHomePage = lazy(
  () => import("@/features/auth/pages/DashboardHomePage")
);

const IssuerCreateCertificatePage = lazy(
  () => import("@/features/certificates/pages/IssuerCreateCertificatePage")
);

const IssuerUploadCertificatePage = lazy(
  () => import("@/features/certificates/pages/IssuerUploadCertificatePage")
);

const HolderCertificatesPage = lazy(
  () => import("@/features/certificates/pages/HolderCertificatesPage")
);

const CertificatesListPage = lazy(
  () => import("@/features/certificates/pages/CertificatesListPage")
);

const CertificateDetailsPage = lazy(
  () => import("@/features/certificates/pages/CertificateDetailsPage")
);

const VerifyCertificatePage = lazy(
  () => import("@/features/verification/pages/VerifyCertificatePage")
);

const AdminOverviewPage = lazy(
  () => import("@/features/admin/pages/AdminOverviewPage")
);

const TermsPage = lazy(() => import("@/pages/Terms"));
const PrivacyPage = lazy(() => import("@/pages/Privacy"));
const NotFoundPage = lazy(() => import("@/pages/NotFound"));

const CertificatePreviewPage = lazy(
  () => import("@/pages/CertificatePreview")
);

const ProfileSettingsPage = lazy(
  () => import("@/features/auth/pages/ProfileSettingsPage")
);

/* ─────────────────────────────────────────────
   Doc Requests
───────────────────────────────────────────── */

const OrgDocRequestAgentPage = lazy(
  () => import("@/features/doc-requests/pages/OrgDocRequestAgentPage")
);

const OrgDocRequestsPage = lazy(
  () => import("@/features/doc-requests/pages/OrgDocRequestsPage")
);

const OrgTemplateDetailPage = lazy(
  () => import("@/features/doc-requests/pages/OrgTemplateDetailPage")
);

const MyDocRequestsPage = lazy(
  () => import("@/features/doc-requests/pages/MyDocRequestsPage")
);

const UserDirectSharePage = lazy(
  () => import("@/features/doc-requests/pages/UserDirectSharePage")
);

const InvitePreviewPage = lazy(
  () => import("@/features/doc-requests/pages/InvitePreviewPage")
);

const DocumentViewerPage = lazy(
  () => import("@/features/doc-requests/pages/DocumentViewerPage")
);

const SharedDocumentsAccessPage = lazy(
  () => import("@/features/doc-requests/pages/SharedDocumentsAccessPage")
);

const PostingPage = lazy(
  () => import("@/features/doc-requests/pages/PostingPage")
);

const PublicPostingsPage = lazy(
  () => import("@/features/doc-requests/pages/PublicPostingsPage")
);

/* ─────────────────────────────────────────────
   Certificate Requests
───────────────────────────────────────────── */

const RequestCertificatePage = lazy(
  () => import("@/features/certificates/pages/RequestCertificatePage")
);

const IssuerCertificateRequestsPage = lazy(
  () => import("@/features/certificates/pages/IssuerCertificateRequestsPage")
);

/* ─────────────────────────────────────────────
   Verification Agent
───────────────────────────────────────────── */

const VerificationAgentPage = lazy(
  () => import("@/features/verification/pages/VerificationAgentPage")
);

/* ─────────────────────────────────────────────
   Background Intelligence Suite
   BackgroundCheckPage  → /background-check       (feature workspace)
   EvoKGPage            → /background-check/graph (persona graph)
   PersonaReportsPage   → /background-check/reports (persona reports)
───────────────────────────────────────────── */

const BackgroundCheckPage = lazy(
  () => import("@/features/verification/pages/BackgroundCheckPage")
);

const EvoKGPage = lazy(
  () => import("@/features/verification/pages/EvoKGPage")
);

const PersonaReportsPage = lazy(
  () => import("@/features/verification/pages/PersonaReportsPage")
);

/* ───────────────────────────────────────────── */

function LegacyViewRedirect() {
  const { shareToken } = useParams();
  if (!shareToken) return <Navigate to="/verify" replace />;
  return <Navigate to={`/certificates/${encodeURIComponent(shareToken)}`} replace />;
}

function RouterLoadingFallback() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PageSkeleton />
    </div>
  );
}

/* ─────────────────────────────────────────────
   Router
───────────────────────────────────────────── */

export default function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouterLoadingFallback />}>
        <Routes>

          {/* Landing */}
          <Route element={<BlankLayout />}>
            <Route path="/" element={<LandingPage />} />
          </Route>

          {/* Public */}
          <Route element={<PublicLayout />}>
            <Route path="/login" element={<Navigate to="/signin" replace />} />
            <Route path="/signin" element={<SignInPage />} />
            <Route path="/signup" element={<SignUpPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
          </Route>

          {/* Minimal */}
          <Route element={<MinimalLayout />}>
            <Route
              path="/certificates/:id"
              element={
                <WalletErrorBoundary>
                  <CertificateDetailsPage />
                </WalletErrorBoundary>
              }
            />
            <Route path="/view/:shareToken" element={<LegacyViewRedirect />} />
            <Route path="/request/:token" element={<InvitePreviewPage />} />
            <Route path="/shared-documents/:token" element={<SharedDocumentsAccessPage />} />
            <Route path="/postings" element={<PublicPostingsPage />} />
            <Route path="/posting/:templateId" element={<PostingPage />} />
          </Route>

          <Route path="/forbidden" element={<ForbiddenPage />} />

          {/* Redirect helpers */}
          <Route path="/home" element={<Navigate to="/dashboard" replace />} />
          <Route path="/certificate-form" element={<Navigate to="/issuer/create" replace />} />
          <Route path="/certificates/new" element={<Navigate to="/issuer/create" replace />} />
          <Route path="/certificates/upload" element={<Navigate to="/issuer/upload" replace />} />
          <Route path="/not-found" element={<NotFoundPage />} />

          {/* Protected */}
          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>

              <Route path="/dashboard" element={<DashboardHomePage />} />

              {/* ISSUER */}
              <Route element={<RoleGuard roles={["ISSUER", "ADMIN"]} />}>
                <Route path="/issuer/create" element={<IssuerCreateCertificatePage />} />
                <Route path="/issuer/upload" element={<IssuerUploadCertificatePage />} />
                <Route path="/certificates/preview" element={<CertificatePreviewPage />} />
                <Route path="/issuer/certificate-requests" element={<IssuerCertificateRequestsPage />} />
                <Route path="/issuer/verify-documents" element={<VerificationAgentPage />} />
              </Route>

              {/* HOLDER */}
              <Route element={<RoleGuard roles={["HOLDER", "ISSUER", "ADMIN"]} />}>
                <Route path="/holder/certificates" element={<HolderCertificatesPage />} />
                <Route path="/seecertificates" element={<CertificatesListPage />} />
              </Route>

              {/* ADMIN */}
              <Route element={<RoleGuard roles={["ADMIN"]} />}>
                <Route path="/admin" element={<AdminOverviewPage />} />
              </Route>

              {/* SETTINGS + VERIFY */}
              <Route path="/settings" element={<ProfileSettingsPage />} />
              <Route path="/verify" element={<VerifyCertificatePage />} />

              {/* DOC REQUESTS (ORG SIDE) */}
              <Route element={<RoleGuard roles={["ISSUER", "ORGANIZATION", "ADMIN"]} />}>
                <Route path="/org/doc-requests" element={<OrgDocRequestsPage />} />
                <Route path="/org/doc-requests/agent" element={<OrgDocRequestAgentPage />} />
                <Route path="/org/doc-requests/:templateId" element={<OrgTemplateDetailPage />} />
                <Route path="/document/:assetId" element={<DocumentViewerPage />} />
              </Route>

              {/* USER DOC REQUESTS */}
              <Route path="/doc-requests" element={<MyDocRequestsPage />} />
              <Route element={<RoleGuard roles={["HOLDER", "VERIFIER", "ADMIN"]} />}>
                <Route path="/doc-requests/share" element={<UserDirectSharePage />} />
              </Route>

              {/* HOLDER CERTIFICATE REQUEST */}
              <Route element={<RoleGuard roles={["HOLDER"]} />}>
                <Route path="/requests/new" element={<RequestCertificatePage />} />
              </Route>

              {/* ─────────────────────────────────────────
                  ESCALATION QUEUE + BACKGROUND INTELLIGENCE SUITE
                  All behind ADMIN | VERIFIER | ORGANIZATION guard
              ───────────────────────────────────────── */}
              <Route element={<RoleGuard roles={["ADMIN", "VERIFIER", "ORGANIZATION"]} />}>

                {/* Escalation queue */}
                <Route path="/escalations" element={<EscalationQueuePage />} />

                {/* Background Intelligence feature */}
                <Route path="/background-check" element={<BackgroundCheckPage />} />

                {/* EvoKG Graph Visualization (replaces persona/index.html) */}
                <Route path="/background-check/graph" element={<EvoKGPage />} />

                {/* Persona Reports (replaces persona/reports.html) */}
                <Route path="/background-check/reports" element={<PersonaReportsPage />} />

              </Route>

            </Route>
          </Route>

          {/* 404 */}
          <Route path="*" element={<NotFoundPage />} />

        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
