import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { findLiveAlbum } from "@/lib/album-share";
import { r2, R2_BUCKET_NAME } from "@/lib/r2";

export const dynamic = "force-dynamic";

// Same rule as the images: check the share link, then send the browser to a
// short-lived R2 URL, so a revoked or expired link also silences open pages
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  const live = await findLiveAlbum(token);
  const key = live?.snapshot.musicKey;

  if (!key) {
    return new Response("Not found", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const url = await getSignedUrl(
    r2,
    new GetObjectCommand({ Bucket: R2_BUCKET_NAME, Key: key }),
    { expiresIn: 3600 },
  );

  return new Response(null, {
    status: 302,
    headers: { Location: url, "Cache-Control": "private, max-age=60" },
  });
}
