import { brand } from "@repo/config";
import type { Metadata } from "next";

/**
 * The site's icons in the brand it wears (@repo/config, `brand`): under
 * ISAL-MED-02 the white Bookmark on lapis (the avatar, at 512, 180, 32 and
 * 16 px); before the switch, the first brand's avatar. Browsers' plain
 * /favicon.ico request is rewritten to the brand's file (next.config.ts).
 */
const isal = brand === "isal";

export const brandIcons = {
  apple: isal ? "/icons/isal-avatar-180.png" : "/icons/sal-apple-icon.png",
  favicon: isal ? "/icons/isal-favicon.ico" : "/icons/sal-favicon.ico",
  large: isal ? "/icons/isal-avatar-512.png" : "/icons/sal-avatar-512.png",
  medium: isal ? "/icons/isal-avatar-192.png" : "/icons/sal-avatar-192.png",
  svg: isal
    ? "/brand/isal/ISAL-MED-02-avatar-lapis.svg"
    : "/icons/sal-icon.svg",
  wallet: isal
    ? "/brand/isal/ISAL-MED-02-avatar-wallet.png"
    : "/brand/sal-avatar-wallet.png",
} as const;

export const iconMetadata: NonNullable<Metadata["icons"]> = {
  apple: brandIcons.apple,
  icon: [
    { sizes: "32x32", url: brandIcons.favicon },
    { type: "image/svg+xml", url: brandIcons.svg },
  ],
};
