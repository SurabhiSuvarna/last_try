import { Outlet } from "react-router-dom";
import { Header } from "@/components/ui/header-2";

export default function PublicLayout() {
  return (
    <div className="relative min-h-screen bg-background flex flex-col items-center overflow-hidden">
      {/* Background gradients similar to landing page */}
      <div className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] bg-primary/10 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] bg-pending/10 blur-[120px] rounded-full pointer-events-none" />
      
      {/* Grid Overlay */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)]" />

      <Header links={[]} />

      <main className="w-full flex-1 flex flex-col relative z-10">
        <Outlet />
      </main>
    </div>
  );
}
