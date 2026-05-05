import type { PropsWithChildren, ReactNode } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface AuthCardProps extends PropsWithChildren {
  title: string;
  description: string;
  footer?: ReactNode;
}

export default function AuthCard({ title, description, footer, children }: AuthCardProps) {
  return (
    <Card variant="glass" className="w-full p-2 border-white/10 shadow-2xl bg-background/40 backdrop-blur-xl animate-fade-in">
      <CardHeader className="text-center pb-6">
        <CardTitle className="text-3xl font-extrabold tracking-tight text-white">{title}</CardTitle>
        <CardDescription className="text-base mt-2">{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 px-0">
        {children}
        {footer}
      </CardContent>
    </Card>
  );
}
