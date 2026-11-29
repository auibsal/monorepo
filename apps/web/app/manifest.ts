import { project } from "@repo/config";
import type { MetadataRoute } from "next";
import { brandIcons } from "@/lib/brand-icons";

/**
 * The installable app (your account): the Society's name and avatar in the
 * brand the site wears (@repo/config). Ink at launch, as the footer is.
 */
const manifest = (): MetadataRoute.Manifest => ({
  background_color: "#273236",
  description: `Your account with the ${project.name}: your card, your events and your work.`,
  display: "standalone",
  icons: [
    { sizes: "192x192", src: brandIcons.medium, type: "image/png" },
    { sizes: "512x512", src: brandIcons.large, type: "image/png" },
    {
      purpose: "maskable",
      sizes: "512x512",
      src: brandIcons.large,
      type: "image/png",
    },
  ],
  id: "/account",
  name: project.name,
  scope: "/",
  short_name: project.shortName,
  start_url: "/account",
  theme_color: "#273236",
});

export default manifest;
