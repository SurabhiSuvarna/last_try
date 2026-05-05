import { Outlet } from "react-router-dom";

export default function BlankLayout() {
    return (
        <div className="min-h-screen bg-background flex flex-col">
            <main className="w-full flex-1 flex flex-col">
                <Outlet />
            </main>
        </div>
    );
}
