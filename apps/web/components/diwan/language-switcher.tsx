"use client";

import { Icon } from "@repo/brand/components/sal/icon";
import { cn } from "@repo/brand/lib/utils";
import { brand } from "@repo/config";
import { dirOf, type Locale, locales } from "@repo/internationalization/config";
import { usePathname, useRouter } from "@repo/internationalization/navigation";
import { useLocale, useTranslations } from "next-intl";
import { LanguageList } from "@/components/language-list";
import { mastheadLink } from "@/components/masthead";

/**
 * Switches between English and Arabic: the globe and the other language's
 * name. The address carries the language, so the choice holds as you move
 * between pages.
 */
export const LanguageSwitcher = () => {
  // ISAL-MED-02: every language named in itself, the same as the site's header.
  if (brand === "isal") {
    return <LanguageList />;
  }
  return <OtherLanguage />;
};

const OtherLanguage = () => {
  const t = useTranslations("common");
  const router = useRouter();
  const pathname = usePathname();
  const current = useLocale();
  const other = (locales.find((locale) => locale !== current) ??
    current) as Locale;

  return (
    <button
      className={cn(mastheadLink, "inline-flex items-center gap-1.5")}
      dir={dirOf(other)}
      lang={other}
      onClick={() => {
        router.replace(`${pathname}${window.location.search}`, {
          locale: other,
        });
      }}
      type="button"
    >
      <Icon name="globe" />
      {t("otherLanguage")}
    </button>
  );
};
