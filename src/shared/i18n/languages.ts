export const LANGUAGES = {
  en: { own: 'English', locale: 'en-GB' },
  pl: { own: 'Polski', locale: 'pl-PL' },
  de: { own: 'Deutsch', locale: 'de-DE' },
  es: { own: 'Español', locale: 'es-ES' },
  fr: { own: 'Français', locale: 'fr-FR' },
  ja: { own: '日本語', locale: 'ja-JP' },
  pt: { own: 'Português', locale: 'pt-BR' },
} as const
export type Language = keyof typeof LANGUAGES

export const DEFAULT_LANGUAGE: Language = 'en'
export const LANGUAGE_CODES = Object.keys(LANGUAGES) as Language[]

/** The language meant by its code or its own name. */
export const readLanguage = (text: string): Language | undefined => {
  const wanted = text.trim().toLowerCase()
  return LANGUAGE_CODES.find(code => code === wanted || LANGUAGES[code].own.toLowerCase() === wanted)
}
