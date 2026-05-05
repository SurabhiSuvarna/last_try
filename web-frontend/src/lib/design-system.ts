export const designSystem = {
  color: {
    primary: "hsl(var(--primary))",
    secondary: "hsl(var(--secondary))",
    success: "hsl(var(--success))",
    warning: "hsl(var(--warning))",
    destructive: "hsl(var(--destructive))",
    background: "hsl(var(--background))",
    card: "hsl(var(--card))",
  },
  typography: {
    display: "Sora",
    body: "Manrope",
    mono: "JetBrains Mono",
    scale: [12, 14, 16, 20, 24, 32, 40],
  },
  spacing: {
    base: 4,
    scale: [4, 8, 12, 16, 24, 32, 48, 64],
  },
  buttonVariants: ["default", "secondary", "outline", "ghost", "destructive"],
  cardVariants: ["default", "glass", "gradient"],
  modalPattern: {
    width: "max-w-lg",
    radius: "rounded-xl",
    spacing: "p-6",
  },
} as const;

export type ButtonVariant = (typeof designSystem.buttonVariants)[number];
export type CardVariant = (typeof designSystem.cardVariants)[number];
