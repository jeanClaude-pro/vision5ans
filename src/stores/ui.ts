import { create } from 'zustand'

type Theme = 'light' | 'dark' | 'system'
const read = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
export const remember = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Private browsing: the choice simply lasts until the tab is closed.
  }
}

const dark = window.matchMedia('(prefers-color-scheme: dark)')
function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme === 'dark' || (theme === 'system' && dark.matches) ? 'dark' : 'light'
}

const stored = read('vision.theme')
interface Ui {
  theme: Theme
  hidden: boolean
  /** A money operation is on screen: a new version of the app waits. */
  paying: boolean
  setTheme: (theme: Theme) => void
  toggleHidden: () => void
}
export const useUi = create<Ui>((set, get) => ({
  theme: stored === 'light' || stored === 'dark' ? stored : 'system',
  paying: false,
  hidden: read('vision.hidden') === '1',
  setTheme: (theme) => {
    remember('vision.theme', theme)
    apply(theme)
    set({ theme })
  },
  toggleHidden: () => {
    remember('vision.hidden', get().hidden ? '0' : '1')
    set({ hidden: !get().hidden })
  },
}))
apply(useUi.getState().theme)
dark.addEventListener('change', () => apply(useUi.getState().theme))
