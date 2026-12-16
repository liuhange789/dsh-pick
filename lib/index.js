import { createI18n } from './kit/i18n.js'
import { createLogger, registerCommand, registerTool } from './kit/host.js'
import { collectSignals } from './core/signals.js'
import { describe, recommend } from './core/recommend.js'
import { renderLimits, renderPicks, renderWhy } from './core/render.js'
import { en, zh } from './i18n.js'

export const name = 'dsh-pick'
export const inject = ['tools', 'commands']

const SELF = new Set(['dsh-pick', '@liuhange/dsh-pick'])

const DEFAULT_CONFIG = {
  profile: 'web',
  locale: 'auto',
  limit: 3,
  withLimits: false,
}

export function apply(ctx, config = {}) {
  const settings = { ...DEFAULT_CONFIG, ...config }
  const t = createI18n({ en, zh }, { locale: settings.locale }).t
  const log = createLogger(ctx, name)
  const disposers = []

  const picks = async (options = {}) => {
    const signals = await collectSignals(options.profile ?? settings.profile, process.env)
    const result = recommend(signals, { limit: options.limit ?? settings.limit, skip: SELF })
    log.info(`recommended ${result.recommended.length} of ${result.considered} candidates`)
    const text = renderPicks(result, signals, t)
    return { signals, result, text: options.withLimits ? `${text}\n\n${renderLimits(t)}` : text }
  }

  disposers.push(
    registerCommand(ctx, {
      name: 'pick',
      description: 'At most three plugins for what you actually do, chosen from your local profile and session history.',
      input: '[limit]',
      handler: async (raw) => {
        const limit = Number(raw.trim()) || settings.limit
        return (await picks({ limit })).text
      },
    }),
  )

  disposers.push(
    registerCommand(ctx, {
      name: 'pick-why',
      description: 'Why one package is or is not recommended right now, with its install and remove commands.',
      input: '<package>',
      handler: async (raw) => {
        const entry = describe(raw)
        const signals = await collectSignals(settings.profile, process.env)
        return renderWhy(entry, signals, t)
      },
    }),
  )

  disposers.push(
    registerTool(ctx, {
      name: 'pick_recommend',
      description:
        'Recommend at most three DSH plugins based on what is actually on this machine: installed plugins, packages that never mount, failed tool results, session log size, office files and links touched. Each pick names the local evidence that made it. No account, no telemetry, no paid ranking. Use when the user asks what to install next or which plugin would help.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          profile: { type: 'string', description: 'Profile to inspect, default web' },
          limit: { type: 'number', description: 'How many to recommend, default and maximum 3' },
          includeLimits: { type: 'boolean', description: 'Append what the recommendation cannot know' },
        },
      },
      async execute(args) {
        const limit = Math.min(3, Math.max(1, Number(args.limit) || settings.limit))
        return (await picks({ profile: args.profile, limit, withLimits: args.includeLimits === true })).text
      },
    }),
  )

  disposers.push(
    registerTool(ctx, {
      name: 'pick_explain',
      description:
        'Explain one plugin from the recommendation catalogue: what it unlocks, which local signal points at it right now, and the exact install and remove commands. Says plainly when no signal points at it. Use when the user asks "why this one" or wants to check a recommendation.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          packageName: { type: 'string', description: 'Package name or short name, e.g. dsh-clean' },
          profile: { type: 'string', description: 'Profile to inspect, default web' },
        },
        required: ['packageName'],
      },
      async execute(args) {
        const signals = await collectSignals(args.profile ?? settings.profile, process.env)
        return renderWhy(describe(args.packageName), signals, t)
      },
    }),
  )

  return () => {
    for (const dispose of disposers) {
      try {
        dispose?.()
      } catch {
        // Disposal is best effort.
      }
    }
  }
}
