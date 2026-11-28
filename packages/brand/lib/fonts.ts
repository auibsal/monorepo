/**
 * The brand's faces. The app aliases this module to fonts-isal.ts or
 * fonts-sal.ts by the brand it wears (apps/web/next.config.ts), so a page
 * loads one brand's fonts; anything else (tests, the design system's
 * build) gets the first brand's until the switch.
 */
// biome-ignore lint/performance/noBarrelFile: one module the app swaps by brand.
export { fonts } from "./fonts-sal";
