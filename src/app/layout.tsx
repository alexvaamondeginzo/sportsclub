import type { Metadata, Viewport } from "next";
import { Toaster } from "@/components/ui/sonner";
import { barlow, barlowCondensed } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "SportsClub",
    template: "%s · SportsClub",
  },
  description: "Gestión de clubes deportivos: jugadores, entrenamientos, asistencia y cuotas.",
  robots: { index: false, follow: false }, // until launch
};

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${barlow.variable} ${barlowCondensed.variable} dark h-full`}>
      <body className="min-h-full">
        {children}
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
