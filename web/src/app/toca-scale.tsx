import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";
import type { TocaItem } from "../shared/api.ts";
import { labelWidth, placeLabels } from "./scale-layout.ts";
import { SCALE_MARKS, scalePosition, waitingMinutes } from "./waiting.ts";

/** The id of an item of the list, which its mark on the scale links to. */
export function itemId(index: number): string {
  return `toca-${index}`;
}

/** Used until the scale has been measured (and where nothing is laid out, as in a test without a screen). */
const FALLBACK_WIDTH = 1000;

/** How wide the scale is now, in pixels, and while it changes (the window, the side column…). */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const element = ref.current;
    if (element === null) {
      return;
    }
    const measure = () => setWidth(element.clientWidth);
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { ref, width: width > 0 ? width : FALLBACK_WIDTH };
}

/**
 * The time scale: from 10 minutes to 3 days, logarithmic. Each thing is a mark with its short reference
 * that links to its place in the list; what is outside the scale goes to the edge. `items` are the ones
 * shown, each with its place `index` in the list. Things that wait almost the same have their labels one
 * above the other (`scale-layout.ts`), so none covers another and each one is a target that can be pressed.
 */
export function TocaScale({ items, now }: { items: TocaItem[]; now: number }) {
  const { ref, width } = useWidth<HTMLElement>();
  const positions = items.map((item) => scalePosition(waitingMinutes(item.since, now)));
  const { placed, lanes } = placeLabels(
    items.map((item, index) => ({
      x: ((positions[index] ?? 0) / 100) * width,
      width: labelWidth(item.shortReference),
    })),
    width,
  );
  return (
    <nav
      ref={ref}
      className="scale"
      aria-label="Lo que espera, por tiempo"
      style={{ "--lanes": lanes } as CSSProperties}
    >
      <div className="ruler" aria-hidden="true" />
      {SCALE_MARKS.map(([minutes, label]) => (
        <div
          key={minutes}
          className="tick"
          style={{ left: `${scalePosition(minutes)}%` }}
          aria-hidden="true"
        >
          <span>{label}</span>
        </div>
      ))}
      {items.map((item, index) => (
        <a
          key={itemId(index)}
          className="needle"
          href={`#${itemId(index)}`}
          style={
            {
              left: `${positions[index]}%`,
              width: `${labelWidth(item.shortReference)}px`,
              "--lane": placed[index]?.lane ?? 0,
              "--shift": `${placed[index]?.shift ?? 0}px`,
            } as CSSProperties
          }
        >
          <b>{item.shortReference}</b>
          <i aria-hidden="true" />
        </a>
      ))}
    </nav>
  );
}
