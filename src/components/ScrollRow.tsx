import { Children, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { paginate } from "../lib/paginate";

const GAP = 6;
const ARROW = 34;

/**
 * One row of buttons shown a page at a time, centered between ‹ › buttons.
 * The arrows appear only when there's more than one page and are grayed out at either end.
 * `active` is the index of the selected item, so its page is shown when the selection changes.
 */
export function ScrollRow({ label, active, children }: { label: string; active: number; children: ReactNode }) {
  const items = Children.toArray(children);
  const box = useRef<HTMLDivElement>(null);
  const measure = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<number[][]>([]);
  const [pageNo, setPageNo] = useState(0);

  // Re-split into pages whenever the row or the buttons change size.
  useLayoutEffect(() => {
    const el = box.current, m = measure.current;
    if (!el || !m) return;
    const update = () => {
      const widths = Array.from(m.children).map(c => (c as HTMLElement).offsetWidth);
      const all = paginate(widths, el.clientWidth, GAP);
      setPages(all.length > 1 ? paginate(widths, el.clientWidth - 2 * (ARROW + GAP), GAP) : all);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    ro.observe(m);
    return () => ro.disconnect();
  }, []);

  // Show the page holding the selected button when the selection or the pages change.
  useEffect(() => {
    const at = pages.findIndex(p => p.includes(active));
    if (at >= 0) setPageNo(at); // eslint-disable-line react-hooks/set-state-in-effect -- syncs to measured layout
  }, [active, pages]);

  const shown = pages.length ? pages[Math.min(pageNo, pages.length - 1)] : items.map((_, i) => i);
  const many = pages.length > 1;

  return (
    <div className={many ? "scrollrow paged" : "scrollrow"} ref={box}>
      <div className="measure" ref={measure} aria-hidden="true" inert>{items}</div>
      {many && <button type="button" className="arrow" aria-label={`Show earlier ${label.toLowerCase()}`} disabled={pageNo === 0} onClick={() => setPageNo(n => n - 1)}>‹</button>}
      <div className="tabs" role="group" aria-label={label}>{shown.map(i => items[i])}</div>
      {many && <button type="button" className="arrow" aria-label={`Show more ${label.toLowerCase()}`} disabled={pageNo >= pages.length - 1} onClick={() => setPageNo(n => n + 1)}>›</button>}
    </div>
  );
}
