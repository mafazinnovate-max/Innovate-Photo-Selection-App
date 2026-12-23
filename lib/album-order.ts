// Pure helpers, shared by the server and the editor in the browser

// Spreads are ordered by file name: 01.jpg, 02.jpg, ... 10.jpg
export function sortByFileName<T extends { fileName: string | null }>(
  images: T[],
) {
  return [...images].sort((a, b) =>
    (a.fileName ?? "").localeCompare(b.fileName ?? "", undefined, {
      numeric: true,
    }),
  );
}

// The admin's saved page order comes first. Images missing from it (new
// uploads) follow in file name order, and ids of deleted images are skipped.
export function orderSpreads<T extends { id: string; fileName: string | null }>(
  images: T[],
  order: string[],
) {
  const byId = new Map(images.map((image) => [image.id, image]));
  const placed = [...new Set(order)].flatMap((id) => byId.get(id) ?? []);
  const done = new Set(placed.map((image) => image.id));

  return [...placed, ...sortByFileName(images.filter((i) => !done.has(i.id)))];
}
