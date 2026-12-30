import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Toaster } from "@/components/toaster";
import { StaleDeploymentGuard } from "@/components/stale-deployment-guard";

export const metadata: Metadata = {
  title: { default: "DUDA LASH DESIGNER — Gestão", template: "%s · DUDA LASH DESIGNER" },
  description: "Sistema administrativo privado de gestão da DUDA LASH DESIGNER.",
  applicationName: "DUDA LASH DESIGNER — Gestão",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Duda Lash" },
  icons: { icon: "/icons/icon.svg", apple: "/icons/apple-touch-icon.png" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F8F7F4" },
    { media: "(prefers-color-scheme: dark)", color: "#101D3A" },
  ],
  width: "device-width", initialScale: 1, maximumScale: 5, viewportFit: "cover",
};

const themeScript = `(function(){try{var t=localStorage.getItem('duda-theme')||'claro';var d=t==='escuro'||(t==='sistema'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light';}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>
        {children}
        <StaleDeploymentGuard />
        <Toaster />
        <script dangerouslySetInnerHTML={{ __html: `if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){})})}` }} />
      </body>
    </html>
  );
}
