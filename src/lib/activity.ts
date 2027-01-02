/**
 * Is somebody using the app? One moment kept for all tabs: working in one keeps the others open. It is only a
 * time, never who or what. The server keeps its own clock and decides; this one lets the app warn in time.
 */
export const IDLE_MS = 10 * 60_000
/** The warning comes one minute before. */
export const WARN_MS = IDLE_MS - 60_000
const KEY = 'vision.active'

let last = Date.now()
let written = 0
const stored = () => {
  try {
    const value = Number(localStorage.getItem(KEY))
    // A clock set back must not keep anyone signed in.
    return value <= Date.now() ? value : 0
  } catch {
    return 0
  }
}
export const lastActivity = () => Math.max(last, stored())
export const idleFor = () => Date.now() - lastActivity()

export function touch() {
  last = Date.now()
  if (last - written < 2000) return
  written = last
  try {
    localStorage.setItem(KEY, String(last))
  } catch {
    // Storage is blocked: each tab simply counts for itself.
  }
}

/** When the server last heard that somebody is here. */
let told = 0
/** The mark put on a request made while a person is there. Requests the app makes alone do not carry it. */
export function presence(): Record<string, string> {
  if (idleFor() > 60_000) return {}
  told = Date.now()
  return { 'x-user-active': '1' }
}
/** Someone is writing or reading without asking the server for anything: it has to be told. */
export const shouldTell = () => idleFor() < 60_000 && Date.now() - told > 60_000
