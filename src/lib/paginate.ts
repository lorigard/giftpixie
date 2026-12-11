/** Splits item widths into pages that each fit in `room` pixels, filling left to right. */
export function paginate(widths: number[], room: number, gap = 6): number[][] {
  const pages: number[][] = [];
  let page: number[] = [], used = 0;
  widths.forEach((w, i) => {
    const need = page.length ? used + gap + w : w;
    if (page.length && need > room) { pages.push(page); page = [i]; used = w; }
    else { page.push(i); used = need; }
  });
  if (page.length) pages.push(page);
  return pages;
}
