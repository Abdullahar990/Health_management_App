import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { SessionProvider } from "@/lib/session";
import Shell from "@/components/Shell";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const title = "Health appointments: clinic booking demo";
const description = "A student demo of a clinic appointment system, with made-up patients and doctors. Not a real health service.";

export const metadata = {
  metadataBase: new URL("https://abdullah-health-demo.vercel.app"),
  title,
  description,
  openGraph: { title, description, images: "/og.png" },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable}`}>
        <SessionProvider>
          <Shell>{children}</Shell>
        </SessionProvider>
      </body>
    </html>
  );
}
