// Where the labels of the time scale go so that none covers another and each one can be pressed
// (hito-1.md «Lo que le toca a Pedro»): what waits almost the same falls on the same spot, so the labels
// go one above the other, in lanes as high as a target (44 px), and each one stays inside the scale.

/** The height of a lane in pixels: the size of a target that can be pressed (diseno.md «Aspecto»). */
export const LANE_HEIGHT = 44;
/** The empty space kept between two labels of a lane. */
export const LABEL_GAP = 6;
/** What a label is wide without its text: its padding (6 px a side) and border (1 px), plus some slack. */
const LABEL_CHROME = 16;
/** What each letter of a label is wide, in pixels: Geist Mono at 12 px is 7.2, and it is rounded up. */
const LETTER = 7.4;

/** How wide the label of a mark is, in pixels: its text in monospace and a target's minimum. */
export function labelWidth(text: string): number {
  return Math.max(LANE_HEIGHT, Math.ceil([...text].length * LETTER) + LABEL_CHROME);
}

export interface ScaleLabel {
  /** The place of its mark on the scale, in pixels from the left. */
  x: number;
  /** How wide the label is, in pixels. */
  width: number;
}

export interface PlacedLabel {
  /** How far the label is moved sideways from its mark to stay inside the scale, in pixels. */
  shift: number;
  /** The lane it goes in: 0 is the one closest to the ruler. */
  lane: number;
}

export interface LabelLayout {
  /** In the order of the labels given. */
  placed: PlacedLabel[];
  /** How many lanes are used: at least 1. */
  lanes: number;
}

/**
 * Puts each label in the lowest lane where it does not touch another (with `LABEL_GAP` between them),
 * from left to right. A label that would go out of the scale is moved in, and its mark stays where it is;
 * one wider than the scale is centered. `width` is the width of the scale in pixels.
 */
export function placeLabels(labels: ScaleLabel[], width: number): LabelLayout {
  const centered = labels.map((label, index) => {
    const half = label.width / 2;
    const center =
      label.width >= width ? width / 2 : Math.min(Math.max(label.x, half), width - half);
    return { index, center, half };
  });
  const order = [...centered].sort((a, b) => a.center - b.center || a.index - b.index);
  /** The right edge of what is furthest right in each lane. */
  const reach: number[] = [];
  const placed: PlacedLabel[] = [];
  for (const { index, center, half } of order) {
    const left = center - half;
    let lane = reach.findIndex((edge) => edge + LABEL_GAP <= left);
    if (lane === -1) {
      lane = reach.length;
      reach.push(Number.NEGATIVE_INFINITY);
    }
    reach[lane] = Math.max(reach[lane] ?? Number.NEGATIVE_INFINITY, center + half);
    placed[index] = { shift: center - (labels[index]?.x ?? center), lane };
  }
  return { placed, lanes: Math.max(1, reach.length) };
}
