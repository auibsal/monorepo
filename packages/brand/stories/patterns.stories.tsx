import {
  BandDivider,
  CertificateBorder,
  EndMark,
  type Part,
  Pattern,
  parts,
  SectionBreak,
} from "@repo/brand/components/sal/pattern";
import type { Meta, StoryObj } from "@storybook/react";

/**
 * ISAL-MED-02's two patterns and four ornaments (the guide, section 10;
 * packages/brand/assets/patterns). A pattern is a ground for a surface that
 * carries nothing of its own: one per piece, one color (its owner's), line
 * or fill, three set sizes, always to the edges; never behind text, under
 * the logo, in forms, email, your account or the Diwan. The ornaments come
 * from the rosette's line form, never smaller than the text, never as
 * bullets, icons or a headline's decoration. Shown under ISAL-MED-02 only.
 */
const meta = {
  title: "Components/Patterns and ornaments",
} satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

const NAMES: Record<Part, string> = {
  company: "The Company · crimson",
  events: "Events · green",
  "next-stop": "Next Stop · teal",
  partnerships: "Second Chapter · plum",
  qirtas: "Qirtas · clay",
  society: "The Society · lapis",
  tour: "The Typewriter Tour · ochre",
};

/** The Ishtar rosette, the signature: the default for every empty ground. */
export const IshtarRosette: Story = {
  render: () => (
    <div className="grid max-w-4xl gap-8">
      <figure className="grid gap-2">
        <Pattern className="h-40" form="fill" />
        <figcaption className="type-caption">
          Fill, small: white on the color. The card and the site’s bands.
        </figcaption>
      </figure>
      <figure className="grid gap-2" data-theme="light">
        <Pattern className="h-40" form="line" />
        <figcaption className="type-caption">
          Line, small: the color on paper.
        </figcaption>
      </figure>
      <figure className="grid gap-2">
        <Pattern className="h-72" form="fill" size="large" />
        <figcaption className="type-caption">
          Fill, large: covers, inside covers and posts.
        </figcaption>
      </figure>
      <figure className="grid gap-2">
        <Pattern className="h-96" form="fill" size="very-large" />
        <figcaption className="type-caption">
          Fill, very large: backdrops, banners and roll-ups.
        </figcaption>
      </figure>
    </div>
  ),
};

/** The ringed marbling, for endpapers only: Qirtas’s inside covers (clay), notebooks, playbills. */
export const RingedMarbling: Story = {
  render: () => (
    <div className="grid max-w-4xl gap-8 sm:grid-cols-2">
      <figure className="grid gap-2">
        <Pattern
          className="aspect-[12/17]"
          form="fill"
          part="qirtas"
          pattern="marbling"
          size="large"
        />
        <figcaption className="type-caption">
          Fill in clay: Qirtas’s inside covers.
        </figcaption>
      </figure>
      <figure className="grid gap-2" data-theme="light">
        <Pattern
          className="aspect-[12/17]"
          form="line"
          pattern="marbling"
          size="large"
        />
        <figcaption className="type-caption">Line, on paper.</figcaption>
      </figure>
    </div>
  ),
};

/** One color per piece, its owner’s: lapis for the Society, a part’s committee color for the part. */
export const ByPart: Story = {
  render: () => (
    <ul className="grid max-w-4xl gap-6 sm:grid-cols-2">
      {parts.map((part) => (
        <li className="grid gap-2" key={part}>
          <Pattern className="h-24" part={part} />
          <span className="type-caption">{NAMES[part]}</span>
        </li>
      ))}
    </ul>
  ),
};

/** The section break, the end mark and the band divider, in the piece’s color. */
export const Ornaments: Story = {
  render: () => (
    <div className="type-body max-w-[65ch]">
      <p>
        The stalls open early and the readers come before the heat. By nine
        the street is full.
      </p>
      <SectionBreak part="qirtas" />
      <p>
        …and the sellers came back to the same corners, as they have every
        Friday.
        <EndMark />
      </p>
      <BandDivider />
      <p className="type-caption">
        Section break: one rosette, centered, where a long piece changes
        scene. End mark: one rosette after the last word of a Qirtas piece.
        Band divider: a row of rosettes between the major parts of a page,
        at most one per page.
      </p>
    </div>
  ),
};

/** The rosette border with its hairline frame: charters, certificates and awards only. */
export const CertificateFrame: Story = {
  render: () => (
    <div
      className="relative aspect-[297/210] max-w-3xl bg-white"
      data-theme="light"
    >
      <CertificateBorder />
    </div>
  ),
};
