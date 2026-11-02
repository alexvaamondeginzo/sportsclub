import type { Metadata, Viewport } from "next";
import { Toaster } from "@/components/ui/sonner";
import { instrumentSans } from "./fonts";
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
  themeColor: "#f5f7f6",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${instrumentSans.variable} h-full`}>
      <body className="min-h-full">
        {children}
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
