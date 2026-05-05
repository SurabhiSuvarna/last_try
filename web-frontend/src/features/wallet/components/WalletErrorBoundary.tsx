import React from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

type WalletErrorBoundaryState = {
  hasError: boolean;
  message: string;
};

export class WalletErrorBoundary extends React.Component<
  React.PropsWithChildren,
  WalletErrorBoundaryState
> {
  state: WalletErrorBoundaryState = {
    hasError: false,
    message: "Wallet integration failed to render.",
  };

  static getDerivedStateFromError(error: unknown): WalletErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : "Wallet error.",
    };
  }

  handleRetry = () => {
    this.setState({ hasError: false, message: "Wallet integration failed to render." });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-5 text-sm">
        <div className="mb-3 flex items-center gap-2 font-semibold text-destructive">
          <AlertCircle className="h-4 w-4" />
          Wallet Error
        </div>
        <p className="mb-4 text-muted-foreground">{this.state.message}</p>
        <Button variant="destructive" onClick={this.handleRetry}>
          Retry wallet UI
        </Button>
      </div>
    );
  }
}
