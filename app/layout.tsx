import type { Metadata } from "next";
import { Geist, Geist_Mono, Figtree } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import ToastProvider from "@/components/providers/toast-provider";

const SITE_URL = "https://picknnovate.innovateweddingcompany.com";

const figtree = Figtree({
  subsets: ["latin"],
  variable: "--font-sans",
});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),

  title: {
    default: "PICKNNOVATE | Photo Selection & Studio Management Software",
    template: "%s | PICKNNOVATE",
  },

  description:
    "PICKNNOVATE is an all-in-one platform for photography studios. Simplify online photo selection, client proofing, project management, contracts, quotations, team management and business websites.",

  applicationName: "PICKNNOVATE",

  keywords: [
    "PICKNNOVATE",
    "Picknnovate",
    "online photo selection software",
    "photo selection app",
    "wedding photo selection software",
    "photography client proofing",
    "online photo proofing",
    "photography studio management software",
    "photographer business management",
    "client photo selection gallery",
    "wedding photography software",
  ],

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },

  openGraph: {
    type: "website",
    locale: "en_IN",
    url: SITE_URL,
    siteName: "PICKNNOVATE",
    title:
      "PICKNNOVATE | Photo Selection & Studio Management Software",
    description:
      "One connected workspace for photography studios. Manage photo selection, projects, documents, teams and your business website.",
    images: [
      {
        url: "/picknovate-logo.png",
        width: 1024,
        height: 1024,
        alt: "PICKNNOVATE",
      },
    ],
  },

  twitter: {
    card: "summary_large_image",
    title: "PICKNNOVATE | Photography Studio Management Software",
    description:
      "Simplify photo selection, studio management and your photography business with PICKNNOVATE.",
    images: ["/picknovate-logo.png"],
  },

  icons: {
    icon: "/picknovate-logo.png",
    shortcut: "/picknovate-logo.png",
    apple: "/picknovate-logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={cn(
        "h-full",
        "antialiased",
        geistSans.variable,
        geistMono.variable,
        "font-sans",
        figtree.variable
      )}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <ToastProvider />
        <p>test checkout</p>
      </body>
    </html>
  );
}