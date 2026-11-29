import { brand } from "@repo/config";
import type { CSSProperties } from "react";
import { cn } from "../../lib/utils";

/**
 * The parts of the Society and their committee colors (ISAL-MED-02,
 * section 07): Society-wide pieces are lapis; a part's pieces take its
 * committee's color. One piece, one color.
 */
export const parts = [
  "society",
  "qirtas",
  "company",
  "next-stop",
  "events",
  "tour",
  "partnerships",
] as const;
export type Part = (typeof parts)[number];

const GRADE: Record<Part, [string, string]> = {
  company: ["crimson", "60"],
  events: ["green", "60"],
  "next-stop": ["teal", "60"],
  partnerships: ["plum", "70"],
  qirtas: ["clay", "50"],
  society: ["lapis", "70"],
  tour: ["ochre", "60"],
};

/**
 * A part's color as CSS variables: `--part` (the committee color, on
 * white and paper) and `--part-on-dark` (its grade 20, for the dark page:
 * no brand color sits on ink).
 */
export const partStyle = (part: Part = "society") => {
  const [name, grade] = GRADE[part];
  return {
    "--part": `var(--isal-${name}-${grade})`,
    "--part-on-dark": `var(--isal-${name}-20)`,
  } as CSSProperties;
};

const MASKS = "/brand/isal/patterns/ISAL-MED-02";

/** The three set sizes, by surface: one tile's width. */
const SIZES = {
  large: "30rem",
  small: "15rem",
  "very-large": "60rem",
} as const;

interface PatternProps {
  readonly className?: string;
  /** Line (the color on paper) or fill (white on the color). */
  readonly form?: "fill" | "line";
  readonly part?: Part;
  /** The Ishtar rosette (the default) or the ringed marbling (endpapers only). */
  readonly pattern?: "ishtar" | "marbling";
  /** Small: the card and bands. Large: covers, posts. Very large: backdrops. */
  readonly size?: keyof typeof SIZES;
}

/**
 * A brand pattern, as a ground (ISAL-MED-02, section 10): it fills a
 * surface that carries nothing of its own, always to its edges. Never
 * behind text, under the logo, in forms, email, your account or the
 * Diwan; on the site, at most one band per page. Decorative: hidden from
 * assistive technology. Shown only under ISAL-MED-02.
 */
export const Pattern = ({
  className,
  form = "fill",
  part = "society",
  pattern = "ishtar",
  size = "small",
}: PatternProps) =>
  brand === "isal" ? (
    <div
      aria-hidden="true"
      className={cn("isal-pattern", className)}
      data-form={form}
      data-pattern={pattern}
      style={
        {
          ...partStyle(part),
          "--pattern-mask": `url("${MASKS}-pattern-${pattern}-${form}-mask.svg")`,
          "--pattern-size": SIZES[size],
        } as CSSProperties
      }
    />
  ) : null;

interface OrnamentProps {
  readonly className?: string;
  readonly part?: Part;
}

/**
 * The end mark: one rosette straight after the last word of a Qirtas
 * piece, in the piece's color, the size of the text around it.
 */
export const EndMark = ({ className, part = "qirtas" }: OrnamentProps) =>
  brand === "isal" ? (
    <span
      aria-hidden="true"
      className={cn("isal-ornament isal-rosette ms-[0.3em]", className)}
      style={partStyle(part)}
    />
  ) : null;

/**
 * The section break: one rosette, centered, at the size of the body text,
 * where a long piece changes scene (Chicago's ornament in place of three
 * asterisks). A thematic break, so an <hr>.
 */
export const SectionBreak = ({ className, part = "society" }: OrnamentProps) =>
  brand === "isal" ? (
    <hr
      className={cn(
        "isal-ornament isal-rosette mx-auto my-8 block border-0",
        className
      )}
      style={partStyle(part)}
    />
  ) : (
    <hr className={cn("border-line my-8", className)} />
  );

/**
 * The band divider: a row of rosettes between the major parts of a page,
 * in place of a hairline; at most one per page.
 */
export const BandDivider = ({ className, part = "society" }: OrnamentProps) =>
  brand === "isal" ? (
    <hr
      className={cn(
        "isal-ornament isal-band-divider my-10 block border-0",
        className
      )}
      style={partStyle(part)}
    />
  ) : (
    <hr className={cn("border-line my-10", className)} />
  );

/**
 * The rosette border with its hairline frame: charters, certificates and
 * awards only, in lapis, on paper that stays light. Fills its positioned
 * parent; the content sits inside the frame.
 */
export const CertificateBorder = ({
  className,
}: {
  readonly className?: string;
}) =>
  brand === "isal" ? (
    <div
      aria-hidden="true"
      className={cn(
        "isal-certificate-border pointer-events-none absolute inset-0",
        className
      )}
      style={partStyle("society")}
    />
  ) : null;

/**
 * Where the card's rosette band is cut from the Ishtar rosette, by the card
 * number: each number its own crop of the one drawing, so no two cards
 * match, and the check page shows the same band again.
 */
export const rosetteOffset = (number: number) => {
  // Across, anywhere on the 240 px tile; down, a whole repeat (two rows of
  // the half-drop, 69.6 px), so the band always shows two whole rows.
  const x = (number * 7919) % 240;
  const y = ((number * 104_729) % 3) * 69.6;
  return `-${x}px -${y}px`;
};
