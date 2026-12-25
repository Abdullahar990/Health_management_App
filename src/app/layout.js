import { Suspense } from "react";
import { Inter } from "next/font/google";
import "../kit/glass.css";
import "./globals.css";
import { SessionProvider } from "@/lib/session";
import ClinicProvider from "@/components/Clinic";
import Asleep from "@/components/Asleep";
import Chrome from "@/components/Chrome";
import ToastProvider from "@/components/Toast";
import UrlSheets from "@/components/UrlSheets";
import { themeScript } from "@/lib/theme";

// Fallback after the system fonts, so it is only downloaded where those are missing.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], preload: false });

const title = "Clinic Demo: book a made-up appointment";
const description = "A student demo of a clinic appointment system, with made-up patients and doctors. Not a real health service.";

export const metadata = {
  metadataBase: new URL("https://abdullah-health-demo.vercel.app"),
  title,
  description,
  openGraph: { title, description, images: "/og.png" },
};

export const viewport = { viewportFit: "cover" };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <p className="demo-banner" data-notice>Student demo with made-up people. Not a real health service. Do not enter real health information.</p>
        <SessionProvider>
          <ClinicProvider>
            <ToastProvider>
              <Chrome />
              <Asleep />
              {children}
              <Suspense>
                <UrlSheets />
              </Suspense>
            </ToastProvider>
          </ClinicProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
