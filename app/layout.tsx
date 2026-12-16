import type { Metadata } from "next";
import { IBM_Plex_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Workspace } from "./workspace";

// Brand type ("Calm Fintech"): Plus Jakarta Sans for all text and headings,
// IBM Plex Mono for the figures reps read all day (pay, phone numbers, counts).
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: { default: "AGENT Dial | Operations Workspace", template: "%s · AGENT Dial" },
  description: "The sales-operations workspace for AGENT Dial.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
    apple: "/brand/apple-touch-icon.png",
  },
  manifest: "/manifest.json",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${jakarta.variable} ${plexMono.variable} antialiased`}
      >
        <Workspace>{children}</Workspace>
      </body>
    </html>
  );
}
