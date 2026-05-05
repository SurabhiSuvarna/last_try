import type { PropsWithChildren } from "react";
import { Link, useLocation } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export default function AuthLayout({ children }: PropsWithChildren) {
  const location = useLocation();
  const isSignIn = location.pathname === "/signin";

  return (
    <div className="relative flex-1 w-full flex flex-col items-center justify-center p-4">
      <div className="relative z-10 w-full max-w-[420px] space-y-6 flex flex-col items-center mt-[-8vh]">
        {/* Toggle */}
        <div className="flex bg-background/50 backdrop-blur-md border border-white/10 rounded-full p-1 shadow-inner relative z-20">
            <Link
                to="/signin"
                className={cn(
                    "px-6 py-2 rounded-full text-sm font-medium transition-all duration-300",
                    isSignIn ? "bg-primary text-primary-foreground shadow-md" : "text-muted-foreground hover:text-white"
                )}
            >
                Sign In
            </Link>
            <Link
                to="/signup"
                className={cn(
                    "px-6 py-2 rounded-full text-sm font-medium transition-all duration-300",
                    !isSignIn ? "bg-primary text-primary-foreground shadow-md" : "text-muted-foreground hover:text-white"
                )}
            >
                Sign Up
            </Link>
        </div>

        {/* Content */}
        <div className="w-full">
            {children}
        </div>
      </div>
    </div>
  );
}
