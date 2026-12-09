/**
 * Name of the cookie that remembers whether a folding section was left open.
 * The browser writes it when the section is toggled; the server reads it so the
 * page is rendered the same way on the next visit (no flicker).
 */
export const openSectionCookie = (id: string) => `open-${id}`;
