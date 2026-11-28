import { iconMetadata } from "@/lib/brand-icons";
import { project } from "@repo/config";
import { routing } from "@repo/internationalization/routing";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { AppProviders } from "@/components/diwan/providers";
import { SlimFooter } from "@/components/footer";

// Rendered for each request, so Next can put the request's CSP nonce on
// its scripts (apps/web/proxy.ts): the layout waits for the request, and
// may block rather than ship a static shell.
export const instant = false;

interface DiwanLayoutProperties {
  readonly children: ReactNode;
  readonly params: Promise<{
    locale: string;
  }>;
}

/** The Diwan's titles, in the page's language (decisions.md, Standards). */
export const generateMetadata = async ({
  params,
}: {
  readonly params: Promise<{ locale: string }>;
}): Promise<Metadata> => {
  const { locale } = await params;
  const ar = locale === "ar";
  const diwan = ar ? "الديوان" : "The Diwan";
  const society = ar ? "الجمعية" : project.shortName;
  return {
    // Installable, so phones can show notifications (iPhone needs it).
    appleWebApp: { capable: true, title: ar ? "الديوان" : "Diwan" },
    icons: iconMetadata,
    manifest: "/manifest.webmanifest",
    // The Diwan is for officers: keep it out of search engines.
    robots: { follow: false, index: false },
    title: { default: `${diwan} · ${society}`, template: `%s · ${diwan}` },
  };
};

/**
 * The Diwan, the officers' administration at /diwan on
 * the one site, under the site's own header; a workspace, with the slim
 * footer and the site's version and build (decisions.md, The site). Members' pages are on
 * the site itself (/account and the rest; decisions.md). Client-
 * rendered: every read and write goes to Supabase with the officer's token
 * (Row Level Security decides) or to the API routes under /api with it.
 */
const DiwanLayout = async ({ children, params }: DiwanLayoutProperties) => {
  await connection();
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);
  const { auth, common, diwan, web } = await getMessages();

  // The site's own header frames the Diwan too, so going between them
  // feels like one place.
  return (
    <NextIntlClientProvider
      messages={{
        auth,
        common,
        diwan,
        // "Good to know" and "How was it?" read the same in the event
        // editor as on the event's page.
        web: {
          events: {
            feedback: { ratings: web.events.feedback.ratings },
            goodToKnow: web.events.goodToKnow,
          },
          nav: web.nav,
        },
      }}
    >
      <AppProviders>
        <div className="flex min-h-svh flex-col">
          {children}
          <SlimFooter build />
        </div>
      </AppProviders>
    </NextIntlClientProvider>
  );
};

export default DiwanLayout;
