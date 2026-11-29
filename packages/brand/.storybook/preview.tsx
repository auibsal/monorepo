import { DesignSystemProvider } from "@repo/brand";
import { brand } from "@repo/config";
import { withThemeByDataAttribute } from "@storybook/addon-themes";
import type { Preview } from "@storybook/react";

import "@repo/brand/styles/globals.css";
import "@repo/brand/styles/isal.css";

// The brand the stories wear, as the app's <html> carries it (@repo/config).
if (typeof document !== "undefined") {
  document.documentElement.dataset.brand = brand;
}

/**
 * The design system (SAL-MED-02). Light and dark mode (ink, data-theme="dark")
 * across the site and the Diwan: every story can be checked in both modes
 * (Theme) and in both directions (Direction).
 */
const preview: Preview = {
  decorators: [
    withThemeByDataAttribute({
      attributeName: "data-theme",
      defaultTheme: "light",
      themes: { ink: "dark", light: "light" },
    }),
    (Story, context) => {
      const dir = context.globals.direction === "rtl" ? "rtl" : "ltr";
      return (
        <div
          className="bg-surface text-text p-4"
          dir={dir}
          lang={dir === "rtl" ? "ar" : "en"}
        >
          <DesignSystemProvider dir={dir}>
            <Story />
          </DesignSystemProvider>
        </div>
      );
    },
  ],
  globalTypes: {
    direction: {
      description: "Text direction",
      toolbar: {
        dynamicTitle: true,
        items: [
          { title: "LTR (English)", value: "ltr" },
          { title: "RTL (Arabic)", value: "rtl" },
        ],
      },
    },
  },
  initialGlobals: { direction: "ltr" },
  parameters: {
    chromatic: {
      modes: {
        ink: { direction: "ltr", theme: "ink" },
        "light ltr": { direction: "ltr", theme: "light" },
        "light rtl": { direction: "rtl", theme: "light" },
      },
    },
    controls: {
      matchers: {
        color: /(background|color)$/iu,
        date: /Date$/iu,
      },
    },
    // The kit's sections, in the owner's order (Nov 4, 2026).
    options: {
      storySort: {
        order: [
          "Guide",
          [
            "Introduction",
            "Principles",
            "The logo",
            "Color",
            "Type",
            "Space, motion, icons and parts",
            "Screens",
            "Qirtas",
            "The family of events",
            "Documents and forms",
            "Social and print",
            "Hudhud",
            "Voice",
            "Photography",
            "Files",
            "Templates",
            "Rules in short",
          ],
          "Foundations",
          ["Color", "Type", "Space and shape", "Icons"],
          "Logos",
          "Components",
          "Emails",
          "Social",
          "Print",
        ],
      },
    },
  },
};

export default preview;
