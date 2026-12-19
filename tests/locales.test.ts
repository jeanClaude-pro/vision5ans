import { describe, expect, it } from 'vitest'
import { en } from '../src/locales/en'
import { fr } from '../src/locales/fr'

const flat = (tree: object, prefix = ''): [string, string][] =>
  Object.entries(tree).flatMap(([k, v]) => (typeof v === 'string' ? [[prefix + k, v] as [string, string]] : flat(v as object, `${prefix}${k}.`)))
const FR = new Map(flat(fr))
const EN = new Map(flat(en))
const sources = import.meta.glob('../src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

describe('translations', () => {
  it('exist in both languages, with the same values inside', () => {
    expect([...EN.keys()].sort()).toEqual([...FR.keys()].sort())
    const inside = (text: string) => [...new Set(text.match(/\{\{\w+\}\}/g) ?? [])].sort()
    for (const [key, text] of FR) expect([key, inside(EN.get(key)!)]).toEqual([key, inside(text)])
  })
  it('exist for every key the app uses', () => {
    const missing: string[] = []
    for (const [file, code] of Object.entries(sources)) {
      if (file.includes('/locales/')) continue
      for (const [, key] of code.matchAll(/\bt\(\s*'([\w.]+)'/g)) if (!FR.has(key!) && !FR.has(`${key}_other`)) missing.push(`${file}: ${key}`)
      // t(`loan.${status}`): at least the family must exist.
      for (const [, family] of code.matchAll(/\bt\(\s*`([\w.]+)\./g)) if (![...FR.keys()].some((k) => k.startsWith(`${family}.`))) missing.push(`${file}: ${family}.*`)
      for (const [, a, b] of code.matchAll(/\bt\([^'`)]*\? '([\w.]+)' : '([\w.]+)'/g)) for (const key of [a, b]) if (!FR.has(key!)) missing.push(`${file}: ${key}`)
    }
    expect(missing).toEqual([])
  })
  it('do not leave French words in English, or the reverse', () => {
    for (const [key, text] of EN) expect([key, /[éèêàçù]/.test(text)]).toEqual([key, key.startsWith('profile.') && text.includes('é')])
  })
})
