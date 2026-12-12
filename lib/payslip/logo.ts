import "server-only";

import type { S3Client } from "@aws-sdk/client-s3";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import sharp, { type OverlayOptions } from "sharp";

/*
 * Loads the studio logo (READ ONLY) and returns a small PNG as a data URI so it
 * can be frozen inside a payslip snapshot and drawn by the PDF renderer.
 * Nothing is ever written to R2 or anywhere else.
 */

export type StudioLogoSource = {
    logoUrl: string | null;
    logoStorageKey: string | null;
    logoOptimizedKey: string | null;
    logoZoom: number | null;
    logoPositionX: number | null;
    logoPositionY: number | null;
};

export type LogoResult = {
    /** The studio has a logo configured. */
    configured: boolean;
    /** PNG data URI, or null when none is configured or it could not be loaded. */
    dataUri: string | null;
};

const MAX_LOGO_BYTES = 8 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 8000;

async function getBucketClients(): Promise<{ client: S3Client; bucket: string }[]> {
    const clients: { client: S3Client; bucket: string }[] = [];

    try {
        const mod = await import("@/lib/r2");
        clients.push({ client: mod.r2, bucket: mod.R2_BUCKET_NAME });
    } catch {
        // private bucket not configured
    }

    try {
        const mod = await import("@/lib/r2-public");
        clients.push({ client: mod.r2Public, bucket: mod.R2_PUBLIC_BUCKET_NAME });
    } catch {
        // public bucket not configured
    }

    return clients;
}

async function readObject(
    client: S3Client,
    bucket: string,
    key: string,
): Promise<Buffer | null> {
    try {
        const object = await client.send(
            new GetObjectCommand({ Bucket: bucket, Key: key }),
        );

        if (!object.Body) return null;

        const bytes = await object.Body.transformToByteArray();

        if (bytes.length === 0 || bytes.length > MAX_LOGO_BYTES) return null;

        return Buffer.from(bytes);
    } catch {
        return null;
    }
}

/* Only fetch URLs from hosts we already trust, and never follow redirects (SSRF). */
async function allowedOrigins(): Promise<string[]> {
    const origins = ["https://res.cloudinary.com"];

    try {
        const mod = await import("@/lib/r2-public");
        origins.push(new URL(mod.R2_PUBLIC_URL).origin);
    } catch {
        // public bucket not configured
    }

    return origins;
}

async function fetchTrustedUrl(url: string): Promise<Buffer | null> {
    try {
        const parsed = new URL(url);

        if (parsed.protocol !== "https:") return null;
        if (!(await allowedOrigins()).includes(parsed.origin)) return null;

        const response = await fetch(parsed.toString(), {
            redirect: "error",
            signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        });

        if (!response.ok) return null;

        const bytes = Buffer.from(await response.arrayBuffer());

        if (bytes.length === 0 || bytes.length > MAX_LOGO_BYTES) return null;

        return bytes;
    } catch {
        return null;
    }
}

/*
 * Draws the logo as the sidebar does: a 176-unit circle, 16 units of padding,
 * then the admin's saved position and zoom. Rendered at 2x. Keep in step with sidebar.tsx.
 */
async function toPngDataUri(input: Buffer, frame: StudioLogoSource): Promise<string | null> {
    try {
        const size = 352;
        const zoom = Math.min(Math.max(frame.logoZoom ?? 1, 0.1), 10);
        const box = Math.round(288 * zoom);

        const upright = await sharp(input, { limitInputPixels: 50_000_000 }).rotate().toBuffer();
        const { data, info } = await sharp(upright)
            .resize({ width: box, height: box, fit: "inside" })
            .png()
            .toBuffer({ resolveWithObject: true });

        const left = Math.round(size / 2 + (frame.logoPositionX ?? 0) * 2 - info.width / 2);
        const top = Math.round(size / 2 + (frame.logoPositionY ?? 0) * 2 - info.height / 2);

        // sharp cannot overlay past the canvas, so keep only the visible part.
        const x = Math.max(left, 0);
        const y = Math.max(top, 0);
        const width = Math.min(left + info.width, size) - x;
        const height = Math.min(top + info.height, size) - y;

        const layers: OverlayOptions[] = [];

        if (width > 0 && height > 0) {
            const visible = await sharp(data)
                .extract({ left: x - left, top: y - top, width, height })
                .toBuffer();

            layers.push({ input: visible, left: x, top: y });
        }

        layers.push({
            input: Buffer.from(
                `<svg width="${size}" height="${size}"><circle cx="176" cy="176" r="176"/></svg>`,
            ),
            blend: "dest-in",
        });

        const png = await sharp({
            create: { width: size, height: size, channels: 4, background: "#18181b" },
        })
            .composite(layers)
            .png({ compressionLevel: 9 })
            .toBuffer();

        return `data:image/png;base64,${png.toString("base64")}`;
    } catch {
        return null;
    }
}

export async function loadStudioLogo(studio: StudioLogoSource): Promise<LogoResult> {
    const keys = [studio.logoOptimizedKey, studio.logoStorageKey].filter(
        (key): key is string =>
            Boolean(key) && !key!.startsWith("http://") && !key!.startsWith("https://"),
    );

    const configured = keys.length > 0 || Boolean(studio.logoUrl);

    if (!configured) return { configured: false, dataUri: null };

    let original: Buffer | null = null;

    if (keys.length > 0) {
        const clients = await getBucketClients();

        outer: for (const key of keys) {
            for (const { client, bucket } of clients) {
                original = await readObject(client, bucket, key);

                if (original) break outer;
            }
        }
    }

    if (!original && studio.logoUrl) {
        original = await fetchTrustedUrl(studio.logoUrl);
    }

    if (!original) return { configured, dataUri: null };

    return { configured, dataUri: await toPngDataUri(original, studio) };
}