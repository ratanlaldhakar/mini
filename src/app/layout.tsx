import type { Metadata } from "next";
import "./globals.css";
import "lenis/dist/lenis.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AmbientSoundtrack from "@/components/AmbientSoundtrack";
import SmoothScroller from "@/components/SmoothScroller";
import Preloader from "@/components/Preloader";

export const metadata: Metadata = {
  title: "The Memory Universe of Vasu & Mini",
  description: "An emotional, cinematic, and premium interactive scrapbook celebrating the beautiful friendship journey of Vasu & Mini.",
  keywords: ["Vasu", "Mini", "Friendship", "Memory Universe", "Digital Scrapbook", "Interactive Timeline", "Memory Map"],
  openGraph: {
    title: "The Memory Universe of Vasu & Mini",
    description: "An emotional, cinematic, and premium interactive scrapbook celebrating the beautiful friendship journey of Vasu & Mini.",
    type: "website",
  }
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased light">
      <body className="min-h-full flex flex-col bg-background text-foreground transition-colors duration-300">
        <ThemeProvider>
          <SmoothScroller>
            <Preloader />
            <Navbar />
            <main className="flex-1 w-full flex flex-col pt-16 sm:pt-20 md:pt-24 pb-20 md:pb-0">
              {children}
            </main>
            <Footer />
            <AmbientSoundtrack />
          </SmoothScroller>
        </ThemeProvider>
      </body>
    </html>
  );
}
