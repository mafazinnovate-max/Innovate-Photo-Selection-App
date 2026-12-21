/** Out-of-focus warm bokeh lights behind the trees. */
export function Bokeh() {
  return (
    <>
      <div className="fo-warm" aria-hidden="true" />
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={`fo-bk fo-bk--${n}`} aria-hidden="true" />
      ))}
    </>
  );
}

/**
 * Twinkling fairy lights. Two dot fields are masked by the tree image itself,
 * so the sparkles only ever appear on the tree.
 */
export function TreeTwinkle() {
  return (
    <>
      <div className="fo-tw" aria-hidden="true" />
      <div className="fo-tw fo-tw--b" aria-hidden="true" />
    </>
  );
}
