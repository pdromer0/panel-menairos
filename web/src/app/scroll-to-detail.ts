/**
 * The page moves when a project is chosen on a narrow screen (hito-1.md «Elegir sin saltar»): there the
 * detail is below the whole list of projects, so without moving the page the start of the detail of the
 * last project would be out of the screen. On a wide screen the detail is beside the list and nothing moves,
 * and neither does choosing a tab.
 */

/** The width at which `styles.css` puts the detail below the list (`.proy` in one column). */
export const NARROW_SCREEN = "(max-width: 860px)";

/** What a link to a project says in the state of the navigation: «take me to the start of its detail». */
export const TO_DETAIL = { toDetail: true } as const;

export function asksForDetail(state: unknown): boolean {
  return (
    typeof state === "object" &&
    state !== null &&
    "toDetail" in state &&
    (state as { toDetail: unknown }).toDetail === true
  );
}

export function isNarrowScreen(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia(NARROW_SCREEN).matches;
}

/**
 * Takes the page, in one movement, to the start of the detail. It does nothing on a wide screen, so the
 * page stays where it is. A detail too short to be brought to the top of the screen ends at the end of the
 * page, which is still inside the screen.
 */
export function scrollToDetail(detail: Element | null): void {
  if (detail !== null && isNarrowScreen() && typeof detail.scrollIntoView === "function") {
    detail.scrollIntoView({ block: "start", behavior: "instant" });
  }
}
