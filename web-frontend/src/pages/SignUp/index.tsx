import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAccount, useConnect, useSignMessage, useDisconnect } from "wagmi";
import { ArrowLeft, User, Building2, ShieldCheck, Wallet } from "lucide-react";
import AuthCard from "@/components/auth/AuthCard";
import AuthLayout from "@/components/auth/AuthLayout";
import AuthInput from "@/components/auth/AuthInput";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { connectWeb3AuthWallet } from "@/lib/web3auth";
import { validateEmail, validateName } from "@/utils/validators";

type Role = "OWNER" | "VERIFIER" | "ISSUER";
type Step = "role" | "details";

export default function SignUpPage() {
  const navigate = useNavigate();
  const { address, connector: activeConnector } = useAccount();
  const { connectors, connectAsync } = useConnect();
  const { signMessageAsync } = useSignMessage();
  const { disconnectAsync } = useDisconnect();
  const { signUpWithWallet, loading, error, clearError } = useAuth();

  const [step, setStep] = useState<Step>("role");
  const [role, setRole] = useState<Role | null>(null);

  // Shared fields
  const [email, setEmail] = useState("");

  // Individual (OWNER / VERIFIER) fields
  const [fullName, setFullName] = useState("");

  // Organization (ISSUER) fields
  const [orgName, setOrgName] = useState("");
  const [website, setWebsite] = useState("");

  const [fieldErrors, setFieldErrors] = useState<Record<string, string | null>>({});
  const [localError, setLocalError] = useState<string | null>(null);
  const [loadingWeb3Auth, setLoadingWeb3Auth] = useState(false);
  const [loadingMetaMask, setLoadingMetaMask] = useState(false);
  const [showMetaMask, setShowMetaMask] = useState(false);
  const [hasConsented, setHasConsented] = useState(false);

  const isLoading = loading || loadingWeb3Auth || loadingMetaMask;
  const displayError = localError || error;

  // ── Step 1 → Step 2 ──────────────────────────────────────────────────────
  const handleRoleSelect = (selected: Role) => {
    setRole(selected);
    setStep("details");
    clearError();
    setLocalError(null);
    setFieldErrors({});
  };

  // ── Field validation ──────────────────────────────────────────────────────
  function validateDetails(requireEmail = false): boolean {
    const errors: Record<string, string | null> = {};

    if (role === "ISSUER") {
      errors.orgName = validateName(orgName);
      if (requireEmail) errors.email = validateEmail(email);
    } else {
      errors.fullName = validateName(fullName);
      if (requireEmail) errors.email = validateEmail(email);
    }

    setFieldErrors(errors);
    return !Object.values(errors).some(Boolean);
  }

  // ── Web3Auth path ─────────────────────────────────────────────────────────
  const handleWeb3AuthSignUp = async () => {
    // Email not required upfront — we derive it from Web3Auth
    if (!validateDetails(false)) return;
    clearError();
    setLocalError(null);
    if (!hasConsented) {
      setLocalError("Please accept consent to continue.");
      return;
    }
    setLoadingWeb3Auth(true);

    try {
      const { walletAddress, signMessage, email: embeddedEmail } = await connectWeb3AuthWallet();
      if (!walletAddress) {
        setLocalError("No wallet address received from Web3Auth.");
        return;
      }

      const name = role === "ISSUER" ? orgName.trim() : fullName.trim();
      // Use the email from Web3Auth; fall back to manually-entered email if not available
      const resolvedEmail = embeddedEmail || email.trim();
      const success = await signUpWithWallet({
        walletAddress,
        signMessage,
        authMethod: "embedded",
        consentAccepted: hasConsented,
        name,
        email: resolvedEmail,
        role: role!,
      });

      if (success) navigate("/dashboard", { replace: true });
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Failed to connect with Web3Auth.");
    } finally {
      setLoadingWeb3Auth(false);
    }
  };

  // ── MetaMask path ─────────────────────────────────────────────────────────
  const handleMetaMaskSignUp = async () => {
    if (!validateDetails(true)) return;  // MetaMask needs email
    clearError();
    setLocalError(null);
    if (!hasConsented) {
      setLocalError("Please accept consent to continue.");
      return;
    }
    setLoadingMetaMask(true);

    const metaMaskConnector = connectors.find(
      (c) => c.id.toLowerCase().includes("metamask") || c.id === "injected",
    );

    if (!metaMaskConnector) {
      setLocalError("No wallet extension found. Please install MetaMask.");
      setLoadingMetaMask(false);
      return;
    }

    try {
      let walletAddress = "";
      if (activeConnector?.id === metaMaskConnector.id && address) {
        walletAddress = address;
      } else {
        if (activeConnector) await disconnectAsync();
        const connection = await connectAsync({ connector: metaMaskConnector });
        walletAddress = connection.accounts[0] || "";
      }

      if (!walletAddress) { setLocalError("No wallet address received."); return; }

      const name = role === "ISSUER" ? orgName.trim() : fullName.trim();
      const success = await signUpWithWallet({
        walletAddress,
        signMessage: (message) =>
          signMessageAsync({ account: walletAddress as `0x${string}`, message }),
        authMethod: "external",
        consentAccepted: hasConsented,
        name,
        email: email.trim(),
        role: role!,
      });

      if (success) navigate("/dashboard", { replace: true });
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Failed to connect with MetaMask.");
    } finally {
      setLoadingMetaMask(false);
    }
  };

  // ── STEP 1: Role Picker ───────────────────────────────────────────────────
  if (step === "role") {
    return (
      <AuthLayout>
        <AuthCard
          title="Create Account"
          description="Choose how you'll be using Certisure."
        >
          <div className="space-y-3 pt-1">
            <button
              onClick={() => handleRoleSelect("OWNER")}
              className="w-full group flex items-start gap-4 rounded-xl border border-border bg-card p-4 text-left transition-all hover:border-primary hover:bg-primary/5"
            >
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <User className="h-5 w-5" />
              </div>
              <div>
                <p className="font-semibold text-foreground">Holder</p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Receive, view, and share certificates issued to you.
                </p>
              </div>
            </button>

            <button
              onClick={() => handleRoleSelect("VERIFIER")}
              className="w-full group flex items-start gap-4 rounded-xl border border-border bg-card p-4 text-left transition-all hover:border-primary hover:bg-primary/5"
            >
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="font-semibold text-foreground">Verifier</p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Validate certificates and review trust signals.
                </p>
              </div>
            </button>

            <button
              onClick={() => handleRoleSelect("ISSUER")}
              className="w-full group flex items-start gap-4 rounded-xl border border-border bg-card p-4 text-left transition-all hover:border-primary hover:bg-primary/5"
            >
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <p className="font-semibold text-foreground">Organisation</p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Issue certificates, request documents, and manage your organisation's verification workflow with AI.
                </p>
              </div>
            </button>
          </div>
        </AuthCard>
      </AuthLayout>
    );
  }

  // ── STEP 2: Profile Details + Auth ────────────────────────────────────────
  const isOrganization = role === "ISSUER";
  const roleLabel = role === "ISSUER" ? "Issuer" : role === "VERIFIER" ? "Verifier" : "Holder";

  return (
    <AuthLayout>
      <AuthCard
        title={isOrganization ? "Organisation Details" : "Your Details"}
        description={
          isOrganization ? "Tell us about your organisation." : "Tell us a bit about yourself."
        }
      >
        <div className="space-y-3">
          {/* Back button */}
          <button
            type="button"
            onClick={() => { setStep("role"); clearError(); setLocalError(null); }}
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
            disabled={isLoading}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {roleLabel}
          </button>

          {/* Holder / Verifier fields */}
          {!isOrganization && (
            <AuthInput
              id="signup-fullname"
              label="Full Name"
              placeholder="Jane Doe"
              value={fullName}
              error={fieldErrors.fullName}
              disabled={isLoading}
              onChange={(v) => { setFullName(v); clearError(); }}
            />
          )}

          {/* Organization fields */}
          {isOrganization && (
            <>
              <AuthInput
                id="signup-orgname"
                label="Organisation Name"
                placeholder="Acme University"
                value={orgName}
                error={fieldErrors.orgName}
                disabled={isLoading}
                onChange={(v) => { setOrgName(v); clearError(); }}
              />
              <AuthInput
                id="signup-website"
                label="Website (optional)"
                placeholder="https://acme.edu"
                value={website}
                disabled={isLoading}
                onChange={(v) => setWebsite(v)}
              />
            </>
          )}

          {/* Email: only shown when using MetaMask since Web3Auth provides it automatically */}
          {showMetaMask && (
            <AuthInput
              id="signup-email"
              type="email"
              label={isOrganization ? "Contact Email" : "Email"}
              placeholder="you@example.com"
              value={email}
              error={fieldErrors.email}
              disabled={isLoading}
              onChange={(v) => { setEmail(v); clearError(); }}
            />
          )}

          <label className="flex items-start gap-2 rounded-md border border-border/70 bg-muted/30 p-2.5 text-xs text-muted-foreground">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4"
              checked={hasConsented}
              onChange={(event) => setHasConsented(event.target.checked)}
              disabled={isLoading}
            />
            <span>
              I consent to Certisure authentication processing (DPDP) and accept the{" "}
              <Link to="/terms" className="text-primary hover:underline">Terms</Link>{" "}
              and{" "}
              <Link to="/privacy" className="text-primary hover:underline">Privacy Policy</Link>.
            </span>
          </label>

          {/* Primary CTA */}
          <Button
            className="w-full h-11 text-sm font-medium mt-1"
            onClick={() => void handleWeb3AuthSignUp()}
            disabled={isLoading || !hasConsented}
          >
            {loadingWeb3Auth ? "Opening sign-up…" : "Continue with Google / Email / SMS"}
          </Button>

          {/* Divider */}
          <div className="relative my-1">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">Or</span>
            </div>
          </div>

          {/* MetaMask toggle */}
          {!showMetaMask ? (
            <button
              type="button"
              className="w-full text-xs text-muted-foreground hover:text-foreground flex items-center justify-center gap-1.5 py-1 transition-colors"
              onClick={() => setShowMetaMask(true)}
              disabled={isLoading || !hasConsented}
            >
              <Wallet className="h-3.5 w-3.5" />
              Already have a wallet? Sign up with MetaMask
            </button>
          ) : (
            <Button
              className="w-full h-10 bg-[#F6851B] hover:bg-[#E2761B] text-white text-sm"
              type="button"
              onClick={() => void handleMetaMaskSignUp()}
              disabled={isLoading || !hasConsented}
            >
              {loadingMetaMask ? "Connecting…" : "Sign Up with MetaMask"}
            </Button>
          )}

          {displayError && (
            <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {displayError}
            </p>
          )}
        </div>
      </AuthCard>
    </AuthLayout>
  );
}
