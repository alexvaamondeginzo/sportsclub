import type { Metadata, Viewport } from "next";
import { Toaster } from "@/components/ui/sonner";
import { THEME_SCRIPT } from "@/modules/site/theme-script";
import { barlow, barlowCondensed } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "MAGMA · gestión de clubes deportivos",
    template: "%s · MAGMA",
  },
  description: "Gestión de clubes deportivos: jugadores, entrenamientos, asistencia y cuotas.",
  robots: { index: false, follow: false }, // until launch
};

export const viewport: Viewport = {
  themeColor: "#0b0b0c",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${barlow.variable} ${barlowCondensed.variable} dark h-full`} suppressHydrationWarning>
      <head>
        {/* Light mode of the club app, before the first paint (the choice lives in this device's storage). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full">
        {children}
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
