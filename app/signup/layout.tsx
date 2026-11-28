import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Sign Up | PICKNNOVATE",
    description:
        "Create your PICKNNOVATE account and start managing your photography studio.",
    robots: {
        index: false,
        follow: false,
        googleBot: {
            index: false,
            follow: false,
        },
    },
};

export default function SignupLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return children;
}