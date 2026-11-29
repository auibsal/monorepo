import { project } from "@repo/config";
import type { ReactNode } from "react";
import { logos } from "../../lib/logos";
import { cn } from "../../lib/utils";

type SocialPostGround = "crimson" | "ink" | "white";

interface SocialPostProps {
  readonly className?: string;
  /** The date (and place) line, e.g. "Tuesday, October 13". */
  readonly date: string;
  /**
   * Choose by purpose: crimson for calls and moments, white for events, ink
   * for words worth keeping and recruiting.
   */
  readonly ground: SocialPostGround;
  /** The account handle; the brand puts @auibsal on every post. */
  readonly handle?: string;
  /**
   * Two or three words with a full stop, in one color: Light in English,
   * Regular in Arabic. No accent word and no exclamation marks.
   */
  readonly headline: ReactNode;
  /**
   * One language per post: "ar" mirrors the post and uses the Arabic lockup
   * and Ubuntu Regular.
   */
  readonly lang?: "ar" | "en";
  /** One sentence under the headline. */
  readonly lede?: string;
}

const grounds: Record<
  SocialPostGround,
  { dark: boolean; frame: string; meta: string }
> = {
  crimson: {
    dark: true,
    frame: "bg-[var(--sal-crimson)] text-[var(--sal-white)]",
    meta: "text-[var(--sal-mist)]",
  },
  ink: {
    dark: true,
    frame: "bg-[var(--sal-ink)] text-[var(--sal-white)]",
    meta: "text-[var(--sal-mist)]",
  },
  white: {
    dark: false,
    frame: "bg-[var(--sal-white)] text-[var(--sal-ink)]",
    meta: "",
  },
};

/** Units of 1/1080 of the post's width, as in the brand's bundle.css. */
const u = (n: number) => `calc(${n} * 100cqw / 1080)`;

/**
 * The brand's Social Post (packages/brand/assets/components/previews/SocialPost.md): 1080 ×
 * 1350 at any width, in one language. The lockup in the post's language at
 * the top start; a headline in one color (Light in English, Regular in
 * Arabic) with nothing above it; one sentence; the date and
 * @auibsal at the bottom start.
 */
export const SocialPost = ({
  className,
  date,
  ground,
  handle = `@${project.handle}`,
  headline,
  lang = "en",
  lede,
}: SocialPostProps) => {
  const style = grounds[ground];
  const arabic = lang === "ar";
  const lockup = arabic ? logos["horizontal-ar"] : logos.horizontal;
  return (
    <div
      className={cn("@container w-full", arabic && "font-arabic", className)}
      dir={arabic ? "rtl" : "ltr"}
      lang={lang}
    >
      <div
        className={cn(
          "relative aspect-[4/5] w-full overflow-hidden font-sans",
          style.frame
        )}
      >
        {/* biome-ignore lint/performance/noImgElement: SVG lockup, served as supplied */}
        <img
          alt={project.name}
          className="absolute w-auto"
          height={132}
          src={style.dark ? lockup.onDark : lockup.onLight}
          style={{ height: u(132), insetInlineStart: u(80), top: u(72) }}
          width={Math.round(132 * lockup.aspect)}
        />
        <h2
          className={cn(
            "absolute m-0",
            arabic
              ? "leading-[1.3] font-normal"
              : "leading-none font-light tracking-[-0.03em]"
          )}
          style={{
            fontSize: u(arabic ? 132 : 160),
            insetInline: u(80),
            top: u(330),
          }}
        >
          {headline}
        </h2>
        {lede ? (
          <p
            className={cn(
              "absolute m-0 max-w-[24ch]",
              arabic ? "leading-[1.7]" : "leading-[1.4]"
            )}
            style={{
              fontSize: u(arabic ? 42 : 38),
              insetInlineStart: u(80),
              top: u(760),
            }}
          >
            {lede}
          </p>
        ) : null}
        <p
          className={cn(
            "absolute m-0",
            arabic ? "leading-[1.7]" : "leading-[1.4] font-medium",
            style.meta
          )}
          style={{
            bottom: u(72),
            fontSize: u(arabic ? 30 : 28),
            insetInlineStart: u(80),
          }}
        >
          <span className="block">{date}</span>
          <bdi className="block" dir="ltr">
            {handle}
          </bdi>
        </p>
      </div>
    </div>
  );
};
