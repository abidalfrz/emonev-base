import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { PreviewSessionProvider } from "@/features/auth/preview-session";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "E-Monev Pemerintah Daerah",
    template: "%s | E-Monev",
  },
  description:
    "Sistem elektronik monitoring dan evaluasi kinerja serta anggaran pemerintah daerah.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full"><PreviewSessionProvider>{children}</PreviewSessionProvider></body>
    </html>
  );
}
