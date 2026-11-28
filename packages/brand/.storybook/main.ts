import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { brand } from "@repo/config";
import type { StorybookConfig } from "@storybook/nextjs";

const require = createRequire(import.meta.url);

/**
 * This function is used to resolve the absolute path of a package.
 * It is needed in projects that use Yarn PnP or are set up within a monorepo.
 */
const getAbsolutePath = (value: string) =>
  dirname(require.resolve(join(value, "package.json")));

/**
 * The design system, SAL-MED-02 (decisions.md). `bun run build:site` builds
 * it into apps/web/design; the Diwan's page /diwan/media/design lists its
 * entries and draws each in place (files served to staff at
 * /diwan/media/design/kit). Every path in the stories is relative
 * ("brand-kit/…", "brand/…"), so the same stories work in `bun run dev`.
 */
const config: StorybookConfig = {
  addons: [
    getAbsolutePath("@storybook/addon-docs"),
    getAbsolutePath("@storybook/addon-themes"),
  ],
  // The brand switch, for the stories in the browser (@repo/config).
  env: (env) => ({ ...env, NEXT_PUBLIC_BRAND: brand }),
  // No vendor notices or usage reporting in the SAL Design System.
  core: { disableTelemetry: true, disableWhatsNewNotifications: true },
  framework: {
    name: getAbsolutePath("@storybook/nextjs"),
    options: {},
  },
  staticDirs: [
    { from: "../assets/logos", to: "/brand" },
    // Hudhud in the brand's colors: lapis under ISAL-MED-02.
    {
      from: brand === "isal" ? "../assets/mascot/isal" : "../assets/mascot",
      to: "/mascot",
    },
    // ISAL-MED-02's pattern and ornament masks, where the site serves them.
    {
      from: "../../../apps/web/public/brand/isal/patterns",
      to: "/brand/isal/patterns",
    },
    // The design system's own files: tokens, CSS, fonts, icons, the social
    // templates and their PNGs, and the printables, for viewing and download.
    { from: "../assets", to: "/brand-kit" },
    // The sign-in emails' templates (Emails/Sign-in).
    {
      from: "../../database/supabase/templates",
      to: "/auth-templates",
    },
  ],
  // The brand's faces, as the app picks them (apps/web/next.config.ts).
  webpackFinal: (webpack) => {
    webpack.resolve ??= {};
    webpack.resolve.alias = {
      ...webpack.resolve.alias,
      "@repo/brand/lib/fonts": join(
        import.meta.dirname,
        "..",
        "lib",
        brand === "isal" ? "fonts-isal.ts" : "fonts-sal.ts"
      ),
    };
    return webpack;
  },
  stories: [
    "../stories/**/*.mdx",
    "../stories/**/*.stories.@(js|jsx|mjs|ts|tsx)",
  ],
};

export default config;
