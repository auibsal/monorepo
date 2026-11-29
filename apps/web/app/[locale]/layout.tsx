import { brand } from "@repo/config";
import type { Metadata } from "next";
import { iconMetadata } from "@/lib/brand-icons";
import "./styles.css";
// ISAL-MED-02's own rules; an empty file until the switch (next.config.ts).
import "@repo/brand/styles/isal.css";
import { DesignSystemProvider } from "@repo/brand";
import { fonts } from "@repo/brand/lib/fonts";
import { getDirection, locales } from "@repo/internationalization";
import { routing } from "@repo/internationalization/routing";
import type { Viewport } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { themeScript } from "@/lib/theme";

interface LocaleLayoutProperties {
  readonly children: ReactNode;
  readonly params: Promise<{
    locale: string;
  }>;
}

export const generateStaticParams = () => locales.map((locale) => ({ locale }));

// The browser bar follows the mode: white in light, ink in dark.
export const viewport: Viewport = {
  themeColor: [
    { color: "#ffffff", media: "(prefers-color-scheme: light)" },
    { color: "#273236", media: "(prefers-color-scheme: dark)" },
  ],
};

/** The brand's icons on every page (lib/brand-icons.ts). */
export const metadata: Metadata = { icons: iconMetadata };

/**
 * The one document for the whole site: the public pages ((site)) and the
 * Diwan add their messages inside it and share one masthead and
 * footer. Light or dark mode is set on <html> by the theme script. English
 * has no prefix (/events, /diwan/events); other languages do (/ar/…).
 */
const LocaleLayout = async ({ children, params }: LocaleLayoutProperties) => {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  // Lets pages under this layout render statically.
  setRequestLocale(locale);
  const dir = getDirection(locale);
  const { common } = await getMessages();

  return (
    // The theme script sets data-theme on <html> before React hydrates.
    <html
      className={fonts}
      data-brand={brand}
      dir={dir}
      lang={locale}
      suppressHydrationWarning
    >
      <head>
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: our own constant script, no input
          dangerouslySetInnerHTML={{ __html: themeScript }}
        />
      </head>
      <body className="bg-surface text-text">
        <DesignSystemProvider dir={dir} labels={common.ui}>
          {children}
        </DesignSystemProvider>
      </body>
    </html>
  );
};

export default LocaleLayout;
