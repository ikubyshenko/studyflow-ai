import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import "glisse/styles.css";
import { PwaRegister } from "@/components/pwa-register";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "StudyFlow",
  description: "Планируй учёбу и следи за своими задачами.",
  applicationName: "StudyFlow",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "StudyFlow",
  },
  icons: {
    icon: [
      { url: "/logo/mark32.png", sizes: "32x32", type: "image/png" },
      { url: "/logo/mark64.png", sizes: "64x64", type: "image/png" },
      { url: "/logo/mark128.png", sizes: "128x128", type: "image/png" },
      { url: "/logo/mark256.png", sizes: "256x256", type: "image/png" },
      { url: "/logo/mark512.png", sizes: "512x512", type: "image/png" },
      { url: "/logo/mark1024.png", sizes: "1024x1024", type: "image/png" },
    ],
    apple: [{ url: "/logo/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html suppressHydrationWarning lang="ru" data-theme="light" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
