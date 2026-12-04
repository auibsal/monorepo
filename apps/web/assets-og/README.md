Fonts and logos for the drawn link previews (`app/[locale]/og`).

- `Kufam-Regular.ttf`: Kufam Regular (400), Latin and Arabic, from Google
  Fonts (SIL Open Font License), with the GSUB/GPOS Extension lookups (types
  7 and 9) rewritten as the lookups they wrap, so Satori can read them.
  Glyphs and shaping data are unchanged. Regenerate with fontTools: for each
  Extension lookup, set `LookupType` to the wrapped type and `SubTable` to
  the `ExtSubTable` list, then save.
- `ISAL-MED-02-lockup-horizontal-lapis-EN.svg`, `-AR.svg`: from
  `packages/brand/assets/logos/isal`, byte for byte (one per language).
