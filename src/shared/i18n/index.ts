import type { Language } from './languages'
import { de } from './words/de'
import { en } from './words/en'
import type { Words } from './words/en'
import { es } from './words/es'
import { fr } from './words/fr'
import { ja } from './words/ja'
import { pl } from './words/pl'
import { pt } from './words/pt'

export type { Words }

const WORDS: Readonly<Record<Language, Words>> = { en, pl, de, es, fr, ja, pt }

export const wordsIn = (language: Language): Words => WORDS[language]
