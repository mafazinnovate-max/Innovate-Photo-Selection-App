import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
    return {
        id: "/",
        name: "PICKNNOVATE - Photo Selection & Studio Management",
        short_name: "PICKNNOVATE",
        description:
            "Manage photography studios, online photo selection, client galleries and studio operations with PICKNNOVATE.",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "any",
        background_color: "#09090b",
        theme_color: "#09090b",
        categories: ["business", "productivity", "photo"],
        icons: [
            {
                src: "/icon-192x192.png",
                sizes: "192x192",
                type: "image/png",
            },
            {
                src: "/icon-512x512.png",
                sizes: "512x512",
                type: "image/png",
            },
        ],
    };
}