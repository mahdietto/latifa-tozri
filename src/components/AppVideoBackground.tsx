/**
 * Full-viewport static image behind the app (public/images/bg1.png).
 */
export default function AppVideoBackground() {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 h-full min-h-full w-full min-w-full bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: "url('/images/bg1.png')" }}
      aria-hidden
    />
  );
}
