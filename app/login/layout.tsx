import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Login | PICKNNOVATE",
    description: "Login to your PICKNNOVATE photography studio account.",
    robots: {
        index: false,
        follow: false,
        googleBot: {
            index: false,
            follow: false,
        },
    },
};

export default function LoginLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return children;
}