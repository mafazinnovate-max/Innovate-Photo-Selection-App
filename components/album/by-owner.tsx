"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, type ReactNode } from "react";

// Picks the Bride or Groom view from ?folder=. Without a valid owner there is
// nothing to show, so go back to the event and open a folder there.
export default function ByOwner({
  views,
  redirectTo,
}: {
  views: Record<string, ReactNode>;
  redirectTo: string;
}) {
  const router = useRouter();
  const folder = useSearchParams().get("folder");
  const view = folder && Object.hasOwn(views, folder) ? views[folder] : null;

  useEffect(() => {
    if (!view) router.replace(redirectTo);
  }, [view, redirectTo, router]);

  return view;
}