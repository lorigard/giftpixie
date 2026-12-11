/**
 * Occasion looks, chosen with the owner on 2026-12-07. Each look recolors the pixie
 * (public/pixie/<id>.webp, made by brand-assets/make_pixies.py) and the sparkle trail.
 */
export interface Look {
  id: string;
  label: string;
  /** Sparkle trail colors, used in turn along the trail. */
  sparkles: string[];
  /** The two colors of the ribbon stripe under the header. */
  stripe: [string, string];
}

const RAINBOW = ["#ff4d5e", "#FFBF24", "#3ecf73", "#00CFEA", "#b388ff"];

export const LOOKS: Look[] = [
  { id: "brand", label: "Plain", sparkles: ["#FFBF24", "#ffffff", "#00CFEA"], stripe: ["#00CFEA", "#FFBF24"] },
  { id: "christmas", label: "Christmas", sparkles: ["#ff4d5e", "#3ecf73", "#FFBF24", "#ffffff"], stripe: ["#b3122f", "#1d7a4f"] },
  { id: "hanukkah", label: "Hanukkah", sparkles: ["#6f9bff", "#e6edf5", "#ffffff"], stripe: ["#2F5FD0", "#dfe8ec"] },
  { id: "valentines", label: "Valentine's Day", sparkles: ["#ff8fb8", "#ff4d6d", "#ffffff"], stripe: ["#D7263D", "#ff8fb8"] },
  { id: "easter", label: "Easter", sparkles: ["#ffb3d1", "#c9b3ff", "#a8f0dc"], stripe: ["#FBE27A", "#c9b3ff"] },
  { id: "mothers", label: "Mother's Day", sparkles: ["#c9b3ff", "#ff9cc7", "#FFBF24"], stripe: ["#9B7BD8", "#ff9cc7"] },
  { id: "fathers", label: "Father's Day", sparkles: ["#9fc1ff", "#00CFEA", "#e6edf5"], stripe: ["#3D7BE0", "#dfe8ec"] },
  { id: "birthday", label: "Birthdays", sparkles: RAINBOW, stripe: ["#F28C28", "#b388ff"] },
  { id: "wedding", label: "Wedding", sparkles: ["#ffffff", "#f3e2b3", "#dfe8ec"], stripe: ["#ffffff", "#f3e2b3"] },
  { id: "anniversary", label: "Anniversary", sparkles: ["#FFBF24", "#ffffff", "#ff9cc7"], stripe: ["#D4A017", "#ffffff"] },
  { id: "babyshower", label: "Baby shower", sparkles: ["#a8f0dc", "#fff27a", "#ffc2d1"], stripe: ["#8EDCC6", "#ffc2d1"] },
  { id: "graduation", label: "Graduation", sparkles: ["#FFBF24", "#b388ff", "#ffffff"], stripe: ["#6A3FB5", "#FFBF24"] },
];

/** The look for a skin id; unknown or missing ids get the plain brand look. */
export function lookFor(id: string | undefined): Look {
  return LOOKS.find(l => l.id === id) ?? LOOKS[0];
}
