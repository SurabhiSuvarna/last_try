import { Menu, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useUiStore } from "@/store/ui-store";

interface AppHeaderProps {
  onToggleMobileNav: () => void;
}

export default function AppHeader({ onToggleMobileNav }: AppHeaderProps) {
  const openCommandPalette = useUiStore((state) => state.openCommandPalette);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border/70 bg-background/80 px-4 backdrop-blur md:px-6">
      <Button
        variant="ghost"
        size="icon"
        className="md:hidden"
        onClick={onToggleMobileNav}
        aria-label="Open navigation"
      >
        <Menu className="h-5 w-5" />
      </Button>

      <div className="hidden text-sm text-muted-foreground md:block">
        Blockchain certificate issuance, verification, and governance.
      </div>

      <Button variant="outline" size="sm" onClick={openCommandPalette}>
        <Search className="mr-2 h-4 w-4" />
        Commands
      </Button>
    </header>
  );
}
