"use client";

import { cn } from "@repo/brand/lib/utils";
import {
  dirOf,
  getLocaleLabel,
  type Locale,
  locales,
} from "@repo/internationalization/config";
import { Link, usePathname } from "@repo/internationalization/navigation";
import { useLocale, useTranslations } from "next-intl";
import { mastheadLink } from "@/components/masthead";

/**
 * The language switch under ISAL-MED-02 (the guide, The site): every
 * language the site is published in, each named in itself (English ·
 * العربية, and سۆرانی and بادینی once their editions are published), never
 * a flag or a code. The page's own language is named, not linked.
 */
export const LanguageList = () => {
  const t = useTranslations("common");
  const current = useLocale();
  const pathname = usePathname();
  return (
    <nav aria-label={t("languages")}>
      <ul className="flex items-center gap-2">
        {locales.map((locale, index) => (
          <li className="flex items-center gap-2" key={locale}>
            {index > 0 ? (
              <span aria-hidden="true" className="text-text-secondary">
                ·
              </span>
            ) : null}
            {locale === current ? (
              <span
                aria-current="true"
                className={cn(mastheadLink, "text-text-secondary")}
                dir={dirOf(locale)}
                lang={locale}
              >
                {getLocaleLabel(locale as Locale)}
              </span>
            ) : (
              <Link
                className={mastheadLink}
                dir={dirOf(locale)}
                href={pathname}
                hrefLang={locale}
                lang={locale}
                locale={locale as Locale}
              >
                {getLocaleLabel(locale as Locale)}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
};
