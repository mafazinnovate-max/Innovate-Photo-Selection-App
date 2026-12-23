import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { findLiveAlbum } from "@/lib/album-share";
import { snapshotImageKeys } from "@/lib/album-viewer-props";
import { r2, R2_BUCKET_NAME } from "@/lib/r2";

export const dynamic = "force-dynamic";

const notFound = () =>
  new Response("Not found", {
    status: 404,
    headers: { "Cache-Control": "no-store" },
  });

// Checks the share link, then sends the browser to a short-lived R2 URL.
// No long-lived image URL is ever handed to the customer.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string; index: string }> },
) {
  const { token, index } = await params;

  if (!/^\d{1,4}$/.test(index)) return notFound();

  const live = await findLiveAlbum(token);
  const key = live && snapshotImageKeys(live.snapshot)[Number(index)];

  if (!key) return notFound();

  const url = await getSignedUrl(
    r2,
    new GetObjectCommand({ Bucket: R2_BUCKET_NAME, Key: key }),
    { expiresIn: 300 },
  );

  return new Response(null, {
    status: 302,
    headers: {
      Location: url,
      // Short, so a revoked link stops working within about a minute
      "Cache-Control": "private, max-age=60",
    },
  });
}
