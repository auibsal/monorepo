import type {} from "./augment";
import { brandMessages } from "./brand";
import { defaultLocale, isLocale } from "./config";
import type en from "./messages/en.json";

export {
  apiPath,
  apiUrl,
  type Direction,
  defaultLocale,
  diwanPath,
  diwanUrl,
  getDirection,
  getLocaleLabel,
  isLocale,
  type Locale,
  localeDefinitions,
  locales,
  localizedPath,
  siteUrl,
} from "./config";

export type Messages = typeof en;

/** Loads the messages for a locale, falling back to the default locale. */
export const getMessages = async (locale: string): Promise<Messages> => {
  const chosen = isLocale(locale) ? locale : defaultLocale;
  return brandMessages(
    (await import(`./messages/${chosen}.json`)).default as Messages,
    chosen
  );
};

export { brandMessages } from "./brand";
