import { lookFor } from "../lib/looks";

// Sparkle positions along an arc from the wand's star, up and over the word "GiftPixie".
// Coordinates are in the 220×64 box the header gives the brand.
const START = [58, 17], BEND = [120, -16], END = [212, 20];
const COUNT = 14;
const SPARKS = Array.from({ length: COUNT }, (_, i) => {
  const t = (i + 1) / COUNT;
  const x = (1 - t) ** 2 * START[0] + 2 * (1 - t) * t * BEND[0] + t * t * END[0];
  const y = (1 - t) ** 2 * START[1] + 2 * (1 - t) * t * BEND[1] + t * t * END[1];
  return { x: x + (i % 2 ? 2 : -2), y: y + (i % 3 ? 1.5 : -1.5), r: 5.5 - t * 3, star: i % 3 === 0, delay: i * 0.17 };
});

function starPath(x: number, y: number, r: number) {
  const k = r * 0.3, l = r * 1.6;
  return `M${x},${y - l}L${x + k},${y - k}L${x + l},${y}L${x + k},${y + k}L${x},${y + l}L${x - k},${y + k}L${x - l},${y}L${x - k},${y - k}Z`;
}

/** The GiftPixie name with the pixie hovering beside it, sprinkling a trail in the list's colors. */
export function Brand({ skin }: { skin?: string }) {
  const look = lookFor(skin);
  return (
    <div className="brand">
      <img src={`/pixie/${look.id}.webp`} alt="" width={62} height={60} />
      <svg className="trail" viewBox="0 0 220 64" aria-hidden="true">
        <path d={`M${START} Q${BEND} ${END}`} fill="none" stroke={look.sparkles[0]} strokeOpacity=".4" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="1 5" />
        {SPARKS.map((s, i) => {
          const fill = look.sparkles[i % look.sparkles.length];
          const style = { animationDelay: `${s.delay}s` };
          return s.star
            ? <path key={i} className="tw" style={style} fill={fill} d={starPath(s.x, s.y, s.r)} />
            : <circle key={i} className="tw" style={style} fill={fill} cx={s.x} cy={s.y} r={s.r * 0.5} />;
        })}
      </svg>
      <span className="word">GiftPixie</span>
    </div>
  );
}
