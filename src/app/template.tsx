/**
 * Re-mounted on every navigation: gives each page a soft fade-and-rise entrance.
 * Pure CSS, so it works before hydration and respects reduced motion.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
