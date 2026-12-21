import "server-only";

import { DeleteObjectCommand } from "@aws-sdk/client-s3";

import { r2, R2_BUCKET_NAME } from "@/lib/r2";

// Best effort: a failed delete leaves a stray file, it never blocks the admin
export async function deleteStoredObjects(
  keys: (string | null | undefined)[],
) {
  for (const key of new Set(keys)) {
    if (!key) continue;

    try {
      await r2.send(new DeleteObjectCommand({ Bucket: R2_BUCKET_NAME, Key: key }));
    } catch (error) {
      console.error(`Failed to delete R2 object: ${key}`, error);
    }
  }
}
