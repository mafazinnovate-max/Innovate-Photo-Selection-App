import type { ReactNode } from "react";

import AlbumAdminFrame from "@/components/album/album-admin-frame";

// Every e-album admin page (list and studio) gets the normal admin sidebar,
// like the Events pages. The public customer viewer lives at /e-album, outside this layout.
export default function AlbumLayout({ children }: { children: ReactNode }) {
  return <AlbumAdminFrame>{children}</AlbumAdminFrame>;
}