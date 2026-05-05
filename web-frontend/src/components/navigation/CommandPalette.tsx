import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { APP_ROUTE_MAP, getSidebarRoutes } from "@/routes/route-map";
import { useAuthSession } from "@/features/auth/hooks/useAuthSession";
import { useUiStore } from "@/store/ui-store";

export default function CommandPalette() {
  const navigate = useNavigate();
  const { role, isAuthenticated } = useAuthSession();
  const isOpen = useUiStore((state) => state.isCommandPaletteOpen);
  const closeCommandPalette = useUiStore((state) => state.closeCommandPalette);
  const toggleCommandPalette = useUiStore((state) => state.toggleCommandPalette);

  useEffect(() => {
    const handleKeydown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        toggleCommandPalette();
      }
    };

    window.addEventListener("keydown", handleKeydown);
    return () => {
      window.removeEventListener("keydown", handleKeydown);
    };
  }, [toggleCommandPalette]);

  const dashboardActions = isAuthenticated ? getSidebarRoutes(role) : [];
  const publicActions = APP_ROUTE_MAP.filter(
    (route) => !route.isProtected && !route.path.includes(":"),
  );

  const handleSelect = (path: string) => {
    closeCommandPalette();
    navigate(path);
  };

  return (
    <CommandDialog open={isOpen} onOpenChange={(open) => (!open ? closeCommandPalette() : undefined)}>
      <CommandInput placeholder="Jump to route or action..." />
      <CommandList>
        <CommandEmpty>No matching action.</CommandEmpty>

        <CommandGroup heading="Public">
          {publicActions.map((route) => (
            <CommandItem key={route.id} onSelect={() => handleSelect(route.path)}>
              {route.label}
            </CommandItem>
          ))}
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Dashboard">
          {dashboardActions.map((route) => (
            <CommandItem key={route.id} onSelect={() => handleSelect(route.path)}>
              {route.label}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
