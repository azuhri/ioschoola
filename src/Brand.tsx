import mark from '../design/io-schoola-icon.svg?inline';

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="brand">
      <img className="brand-mark" src={mark} alt="" width="34" height="34" />
      <span className="brand-text">
        io.schoola{!compact && <small>Homeschooling</small>}
      </span>
    </span>
  );
}
