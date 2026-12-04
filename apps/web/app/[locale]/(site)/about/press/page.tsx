import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader, Section } from "@/components/section";
import { type LocaleParams, sectionMetadata } from "@/lib/page";

export const generateMetadata = sectionMetadata("web.mediaKit", "/about/press");

// The kit's logos as supplied (packages/brand/assets/logos/isal), the
// white ones shown on lapis (ISAL-MED-02, the logo: white on lapis).
const LOGOS = [
  ["horizontal", "ISAL-MED-02-lockup-horizontal-lapis-EN.svg", false],
  ["horizontalReversed", "ISAL-MED-02-lockup-horizontal-white-EN.svg", true],
  ["stacked", "ISAL-MED-02-lockup-stacked-lapis-EN.svg", false],
  ["stackedReversed", "ISAL-MED-02-lockup-stacked-white-EN.svg", true],
  ["horizontalAr", "ISAL-MED-02-lockup-horizontal-lapis-AR.svg", false],
  ["horizontalArReversed", "ISAL-MED-02-lockup-horizontal-white-AR.svg", true],
  ["bookmark", "ISAL-MED-02-bookmark-lapis.svg", false],
  ["bookmarkWhite", "ISAL-MED-02-bookmark-white.svg", true],
  ["avatar", "ISAL-MED-02-avatar-lapis.svg", false],
] as const;

// Lapis, the committee colors and the neutrals
// (packages/brand/assets/isal/tokens.json).
const COLORS = [
  ["Lapis", "#1d3c78"],
  ["Clay", "#a65a33"],
  ["Crimson", "#9c213e"],
  ["Teal", "#1f6f6b"],
  ["Green", "#2f6b45"],
  ["Ochre", "#8a6420"],
  ["Plum", "#6b3a5e"],
  ["White", "#ffffff"],
  ["Paper", "#f5f2ee"],
  ["Stone", "#e2ddd6"],
  ["Ash", "#5c6568"],
  ["Ink", "#273236"],
] as const;

const MediaKitPage = async ({ params }: LocaleParams) => {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "web.mediaKit" });

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-20 px-4 py-16 sm:py-24">
      <PageHeader lede={t("lede")} title={t("title")} />

      <Section id="name" title={t("nameTitle")}>
        <p className="type-body">{t("name")}</p>
      </Section>

      <Section id="about" title={t("aboutTitle")}>
        <p className="type-body">{t("about")}</p>
      </Section>

      <Section id="logos" title={t("logosTitle")}>
        <p className="type-body">{t("logosNote")}</p>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {LOGOS.map(([key, file, reversed]) => (
            <li
              className="border-line py-space-4 grid gap-3 border-t"
              key={key}
            >
              <div
                className="flex h-32 items-center justify-center p-4"
                data-theme={reversed ? "dark" : "light"}
                style={{
                  background: reversed ? "var(--band)" : "var(--sal-white)",
                }}
              >
                {/* biome-ignore lint/performance/noImgElement: the logo file exactly as supplied */}
                <img
                  alt={t(`logos.${key}`)}
                  className="max-h-full w-auto"
                  height={96}
                  src={`/brand/isal/${file}`}
                  width={192}
                />
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm">{t(`logos.${key}`)}</span>
                <a
                  className="text-sm underline underline-offset-4"
                  download={file}
                  href={`/brand/isal/${file}`}
                >
                  {t("download")}
                </a>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="colors" title={t("colorsTitle")}>
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {COLORS.map(([name, hex]) => (
            <li className="grid gap-2" key={hex}>
              <span
                aria-hidden="true"
                className="border-line h-16 border"
                style={{ background: hex }}
              />
              <span className="text-sm" dir="ltr" lang="en">
                {name}
              </span>
              <span className="type-code text-sm" dir="ltr">
                {hex}
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <p className="type-body">{t("contactPress")}</p>
    </div>
  );
};

export default MediaKitPage;
