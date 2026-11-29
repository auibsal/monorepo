/**
 * The Ishtar rosette's repeat. The kit draws it as a 120-unit square swatch
 * whose half-drop rows fall every 17.4 units, so the square doesn't repeat
 * cleanly; six rows (104.4 units) do. The tile is the same drawing seen
 * through that frame: only the viewBox changes.
 */
export const ISHTAR_REPEAT = 104.4;
export const ishtarTile = (svg: string) =>
  svg
    .replace(/viewBox="0 0 120 120"/u, `viewBox="0 0 120 ${ISHTAR_REPEAT}"`)
    .replace(/height="1200"/u, `height="${ISHTAR_REPEAT * 10}"`);
