import { cn } from "@repo/brand/lib/utils";
import {
  Kufam,
  Mrs_Saint_Delafield,
  Noto_Nastaliq_Urdu,
  Scheherazade_New,
  Ubuntu_Mono,
} from "next/font/google";

/**
 * ISAL-MED-02's type (the guide, section 08): Kufam for everything the
 * Society writes, in every language (Regular 400 for headlines and text,
 * Medium 500 for labels, Bold 700 for emphasis inside a sentence and the
 * Qirtas nameplate; Kufam has no Light); Scheherazade New for the body of
 * Qirtas's pieces only; Ubuntu Mono for codes only; and two hands for
 * signatures, Mrs Saint Delafield (English) and Noto Nastaliq Urdu
 * (Arabic, Sorani and Badini), never preloaded.
 *
 * The app loads this file or fonts-sal.ts, by the brand it wears
 * (@repo/config `brand`; apps/web/next.config.ts aliases `@repo/brand/lib/fonts`),
 * so a page only ever loads one brand's faces.
 */
const kufam = Kufam({
  display: "swap",
  subsets: ["arabic", "latin"],
  variable: "--font-kufam",
  weight: ["400", "500", "700"],
});

const scheherazade = Scheherazade_New({
  display: "swap",
  preload: false,
  subsets: ["arabic", "latin"],
  variable: "--font-scheherazade",
  weight: ["400", "700"],
});

const ubuntuMono = Ubuntu_Mono({
  display: "swap",
  preload: false,
  subsets: ["latin"],
  variable: "--font-ubuntu-mono",
  weight: ["400", "700"],
});

const signature = Mrs_Saint_Delafield({
  display: "swap",
  preload: false,
  subsets: ["latin"],
  variable: "--font-mrs-saint",
  weight: "400",
});

const signatureArabic = Noto_Nastaliq_Urdu({
  display: "swap",
  preload: false,
  subsets: ["arabic"],
  variable: "--font-nastaliq",
  weight: "400",
});

export const fonts = cn(
  kufam.variable,
  scheherazade.variable,
  ubuntuMono.variable,
  signature.variable,
  signatureArabic.variable,
  "touch-manipulation font-sans antialiased"
);
