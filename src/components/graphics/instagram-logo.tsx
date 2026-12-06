/**
 * The official Instagram glyph from Meta's brand resources (public/brand/instagram,
 * see SOURCE.md). Used only where Instagram itself is referenced. It is never drawn
 * with custom paths, recoloured, distorted, animated, or used in place of the
 * Scrollback wordmark.
 *
 * Variants follow the guidelines: the gradient glyph on light or photographic
 * backgrounds, white on dark/colour backgrounds, black on light single-colour ones.
 */
export type InstagramLogoVariant = "gradient" | "black" | "white";

const SRC: Record<InstagramLogoVariant, string> = {
  gradient: "/brand/instagram/glyph-gradient.png",
  black: "/brand/instagram/glyph-black.svg",
  white: "/brand/instagram/glyph-white.svg",
};

export function InstagramLogo({
  size = 24,
  variant = "black",
  decorative = false,
  className,
  style,
}: {
  size?: number;
  variant?: InstagramLogoVariant;
  /** True when adjacent text already says "Instagram". */
  decorative?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- local brand asset; fixed square size, no optimisation needed
    <img
      src={SRC[variant]}
      width={size}
      height={size}
      alt={decorative ? "" : "Instagram"}
      aria-hidden={decorative || undefined}
      draggable={false}
      className={`inline-block shrink-0 select-none ${className ?? ""}`}
      style={{ width: size, height: size, aspectRatio: "1 / 1", objectFit: "contain", ...style }}
    />
  );
}

/** Pick the glyph colour for a background (hex). */
export function instagramVariantFor(bg: string): InstagramLogoVariant {
  const h = bg.replace("#", "");
  if (h.length !== 6) return "white";
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "black" : "white";
}
