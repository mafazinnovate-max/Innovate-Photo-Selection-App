/** Three parallax snow layers (far / mid / near). Pure CSS, compositor-only. */
export function Snowfall({ layers = 'all' }: { layers?: 'far' | 'near' | 'all' }) {
  return (
    <>
      {(layers === 'far' || layers === 'all') && <div className="fo-sn fo-sn1" aria-hidden="true" />}
      {(layers === 'near' || layers === 'all') && (
        <>
          <div className="fo-sn fo-sn2" aria-hidden="true" />
          <div className="fo-sn fo-sn3" aria-hidden="true" />
        </>
      )}
    </>
  );
}
