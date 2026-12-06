// Spark P: a heavy P whose counter is a four-point glint (the moment a claim checks out).
// currentColor, so it follows the theme; the glint is a true cut-out (evenodd), not a fill.
// viewBox is cropped to the glyph so its bottom edge sits exactly on the text baseline.
export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <svg viewBox="22 12 58 76" width={size * 58 / 76} height={size} aria-hidden="true" focusable="false">
      <path fillRule="evenodd" fill="currentColor" d="M22 12H54A26 26 0 0 1 54 64H44V88H22ZM55 23Q56.6 36.4 70 38Q56.6 39.6 55 53Q53.4 39.6 40 38Q53.4 36.4 55 23Z" />
    </svg>
  );
}

// The logo: the Spark P *is* the first letter, so the lockup reads "Pramaan", not "P pramaan".
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`lockup ${className}`}>
      <BrandMark />
      <span aria-hidden="true">ramaan</span>
      <span className="visually-hidden">Pramaan</span>
    </span>
  );
}
