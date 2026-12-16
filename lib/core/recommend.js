import { mb } from './signals.js'

/**
 * The catalogue a recommendation may draw from. Only plugins whose behaviour is
 * described here are ever recommended; there is no paid position and no
 * telemetry, so the list is the same on every machine.
 *
 * Each entry scores itself against the local signals and must explain the score
 * in one sentence a user can check.
 */
export const CATALOG = [
  {
    name: '@liuhange/dsh-doctor',
    tags: ['diagnose', 'conflict', 'plugin'],
    unlocks: 'names the two plugins that fight and which one to drop',
    score: (s) => {
      if (s.unmounted.length) return { weight: 60, reason: `${s.unmounted.length} installed package(s) never declare a bundle patch, so DSH cannot mount them` }
      if (s.pluginCount >= 4) return { weight: 30, reason: `${s.pluginCount} plugins are installed; duplicate tool names are the usual cause of "it stopped working"` }
      return null
    },
  },
  {
    name: 'dsh-explain',
    tags: ['error', 'debug'],
    unlocks: 'turns the next failing command into a cause and a fix',
    score: (s) => {
      if (s.errorResults > 0) return { weight: 55, reason: `${s.errorResults} tool result(s) in your recent sessions look like failures` }
      if (s.sessions === 0) return { weight: 18, reason: 'no session history yet, so the first error will be the first thing to decode' }
      return null
    },
  },
  {
    name: '@liuhange/dsh-clean',
    tags: ['disk', 'cleanup'],
    unlocks: 'reclaims the disk old generations and caches are holding',
    score: (s) => {
      if (s.largestSessionBytes > 8 * 1024 * 1024) return { weight: 58, reason: `one session log is already ${mb(s.largestSessionBytes)} MB` }
      if (s.sessionBytes > 200 * 1024 * 1024) return { weight: 45, reason: `session logs alone hold ${mb(s.sessionBytes)} MB` }
      return null
    },
  },
  {
    name: '@liuhange/dsh-permit',
    tags: ['security', 'audit'],
    unlocks: 'shows what each installed plugin can read, write and call',
    score: (s) => {
      if (s.pluginCount >= 6) return { weight: 40, reason: `${s.pluginCount} third-party plugins are installed and you have not audited what they can reach` }
      if (s.pluginCount >= 3) return { weight: 22, reason: `${s.pluginCount} plugins installed; a capability card per package is one command` }
      return null
    },
  },
  {
    name: 'dsh-export-check',
    tags: ['office', 'documents'],
    unlocks: 'catches the font, field and formula that break a document on someone else\'s machine',
    score: (s) => {
      if (s.officeExtensions.length) return { weight: 50, reason: `your recent tool calls touch ${s.officeExtensions.join(', ')} files` }
      return null
    },
  },
  {
    name: 'dsh-source-check',
    tags: ['research', 'citations'],
    unlocks: 'grades every link in an answer before you forward it',
    score: (s) => {
      if (s.urls >= 3) return { weight: 35, reason: `${s.urls} distinct link(s) appear in your recent tool calls` }
      return null
    },
  },
  {
    name: 'dsh-run-story',
    tags: ['share', 'report'],
    unlocks: 'exports one session as a redacted page for a bug report or tutorial',
    score: (s) => {
      if (s.events >= 40) return { weight: 32, reason: `your recent sessions are long enough (${s.events} events) that a written record beats retyping it` }
      return null
    },
  },
  {
    name: '@liuhange/dsh-first-run',
    tags: ['onboarding'],
    unlocks: 'six checks and one safe demo before you install anything else',
    score: (s) => {
      if (s.sessions <= 1) return { weight: 48, reason: 'you have almost no session history yet, so the guided first hour is the cheapest next step' }
      return null
    },
  },
  {
    name: 'dsh-l5',
    tags: ['authoring', 'publish'],
    unlocks: 'runs the publish contract over a plugin before the registry sees it',
    score: (s) => {
      if (s.workspaceHasPlugin) return { weight: 52, reason: 'the current folder is a DSH plugin package, so the publish checks apply directly' }
      return null
    },
  },
]

/**
 * Rank the catalogue against local signals.
 * Installed packages are reported but never recommended again, and the list is
 * short on purpose: three entries, or fewer when fewer genuinely apply.
 */
export function recommend(signals, options = {}) {
  const limit = options.limit ?? 3
  const installed = signals.installed instanceof Set ? signals.installed : new Set(signals.installed ?? [])
  const skip = new Set(options.skip ?? [])
  const candidates = []
  for (const entry of CATALOG) {
    if (skip.has(entry.name)) continue
    const result = entry.score(signals)
    if (!result) continue
    const isInstalled = installed.has(entry.name)
    candidates.push({ ...entry, ...result, installed: isInstalled })
  }
  candidates.sort((a, b) => {
    if (a.installed !== b.installed) return a.installed ? 1 : -1
    return b.weight - a.weight || a.name.localeCompare(b.name)
  })
  const recommended = candidates.filter((entry) => !entry.installed).slice(0, limit)
  return {
    recommended,
    alreadyInstalled: candidates.filter((entry) => entry.installed),
    considered: candidates.length,
  }
}

/** One catalogue row by package name, for "why this one". */
export function describe(name) {
  const target = String(name ?? '').trim()
  return CATALOG.find((entry) => entry.name === target || entry.name.split('/').pop() === target) ?? null
}
