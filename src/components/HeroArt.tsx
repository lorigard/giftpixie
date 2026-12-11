// The welcome picture: the pixie sprinkling glitter over a gift checklist and a present.
// Art: brand-assets/GiftPixie-final-transparent-1024.png (made with ChatGPT, 2026-12-10), trimmed and
// sized for phones as public/hero.webp (900 px wide).
export function HeroArt() {
  return (
    <img className="hero-art" src="/hero.webp" width={900} height={944}
      alt="GiftPixie: a pixie sprinkling glitter over a gift checklist and a present" />
  );
}
