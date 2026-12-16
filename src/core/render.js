import { bullets, code, table, truncate } from '../kit/md.js'
import { mb } from './signals.js'

/** Why these three: signals first, then the picks with their own reason. */
export function renderPicks(result, signals, t, options = {}) {
  const lines = []
  lines.push(t('signalHead', { profile: signals.profileName }))
  const facts = [
    t('fact.plugins', { count: signals.pluginCount }),
    t('fact.sessions', { count: signals.sessions, mb: mb(signals.sessionBytes) }),
    t('fact.errors', { count: signals.errorResults }),
  ]
  if (signals.unmounted.length) facts.push(t('fact.unmounted', { count: signals.unmounted.length }))
  if (signals.officeExtensions.length) facts.push(t('fact.office', { list: signals.officeExtensions.join(', ') }))
  lines.push(bullets(facts))
  lines.push('')

  if (!result.recommended.length) {
    lines.push(t('nothingToAdd'))
    if (result.alreadyInstalled.length) {
      lines.push('', t('alreadyHave', { count: result.alreadyInstalled.length }))
      lines.push(bullets(result.alreadyInstalled.map((entry) => `${code(entry.name)} — ${entry.unlocks}`)))
    }
    lines.push('', t('honestEmpty'))
    return lines.join('\n')
  }

  lines.push(t('pickHead', { count: result.recommended.length }))
  lines.push('')
  lines.push(
    table(
      [t('col.plugin'), t('col.why'), t('col.unlocks')],
      result.recommended.map((entry) => [entry.name, entry.reason, entry.unlocks]),
    ),
  )
  lines.push('', t('installHead'))
  lines.push(bullets(result.recommended.map((entry) => code(`dsh plugin --profile ${signals.profileName} add ${entry.name}`))))
  if (result.alreadyInstalled.length) {
    lines.push('', t('skippedInstalled', { count: result.alreadyInstalled.length }))
    lines.push(bullets(result.alreadyInstalled.map((entry) => code(entry.name))))
  }
  lines.push('', t('pickNote'))
  return lines.join('\n')
}

/** One package in detail: what it does, what it does not do, how to remove it. */
export function renderWhy(entry, signals, t) {
  if (!entry) return t('unknownPackage')
  const score = entry.score(signals)
  const lines = [`## ${entry.name}`, '']
  lines.push(`${t('unlocks')}: ${entry.unlocks}`)
  lines.push(`${t('tags')}: ${entry.tags.map((tag) => code(tag)).join(', ')}`)
  lines.push('')
  if (score) {
    lines.push(`${t('whyNow')}: ${score.reason}`)
  } else {
    lines.push(t('whyNotNow'))
  }
  lines.push('')
  lines.push(`${t('install')}:`)
  lines.push(code(`dsh plugin --profile ${signals.profileName} add ${entry.name}`))
  lines.push('')
  lines.push(`${t('remove')}:`)
  lines.push(code(`dsh plugin --profile ${signals.profileName} remove ${entry.name}`))
  lines.push('')
  lines.push(t('noTelemetry'))
  return lines.join('\n')
}

/** Honest footer for the shortlist. */
export function renderLimits(t) {
  return [t('limitsHead'), '', bullets([t('limitA'), t('limitB'), t('limitC')])].join('\n')
}

export function truncateReason(reason) {
  return truncate(reason, 160)
}
