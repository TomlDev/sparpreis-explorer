import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PwaClient } from "@/components/PwaClient";

export const metadata: Metadata = {
  title: "Sparpreis-Explorer",
  description: "Pro-Forma-ICE-Finder – ungewöhnlich günstige DB-Fernverkehrstickets finden.",
};

export const viewport: Viewport = {
  themeColor: "#0b1220",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

// Set the theme class before paint to avoid a flash.
const themeInit = `(function(){try{var t=localStorage.getItem('theme');var d=t?t==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;if(d)document.documentElement.classList.add('dark');}catch(e){}})();`;

// App code that doesn't load (a page from before a deploy whose files are gone): reload once
// instead of staying black; the service worker drops its saved pages of the old build.
const chunkRescue = `addEventListener('error',function(e){var t=e.target;var u=t&&(t.src||t.href)||'';if(!/\\/_next\\/static\\//.test(u))return;try{var n=Date.now(),l=+sessionStorage.getItem('bf-chunk-reload')||0;if(n-l<30000)return;sessionStorage.setItem('bf-chunk-reload',String(n));}catch(_){}try{navigator.serviceWorker.controller.postMessage({type:'newBuild'})}catch(_){}var r=function(){location.reload()};try{caches.delete('pages-v1').then(r,r)}catch(_){r()}},true);`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
        <script dangerouslySetInnerHTML={{ __html: chunkRescue }} />
      </head>
      <body className="min-h-screen">
        {children}
        <PwaClient />
      </body>
    </html>
  );
}
