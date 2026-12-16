import path from 'node:path'
import { readText, statSafe } from '../kit/fsx.js'
import { installedPlugins, isDshBundle, readProfile } from '../kit/profile.js'
import { listSessions, readSessionEvents } from '../kit/sessionlog.js'

const OFFICE_EXT = ['.docx', '.pptx', '.xlsx', '.pdf']
const MAX_SESSIONS_TO_READ = 3

/** Everything a recommendation may legitimately be based on. */
export async function collectSignals(profileName = 'web', env = process.env) {
  const profile = await readProfile(profileName, env)
  const plugins = await installedPlugins(profileName, env)
  const installed = new Set(plugins.map((plugin) => plugin.packageName))
  const unmounted = plugins.filter((plugin) => !isDshBundle(plugin.manifest)).map((plugin) => plugin.packageName)
  const sessions = await listSessions(env, { limit: 50 })
  const recent = sessions.slice(0, MAX_SESSIONS_TO_READ)
  const toolNames = new Set()
  const extensions = new Set()
  const urls = new Set()
  let errorResults = 0
  let events = 0
  let messages = 0
  for (const session of recent) {
    const list = await readSessionEvents(session.file)
    events += list.length
    for (const event of list) {
      const data = event?.data ?? {}
      if (event?.type === 'tool/call') {
        const name = data.name ?? data.tool
        if (name) toolNames.add(String(name))
        const args = typeof data.arguments === 'string' ? data.arguments : JSON.stringify(data.arguments ?? {})
        for (const ext of OFFICE_EXT) if (args.toLowerCase().includes(ext)) extensions.add(ext)
        for (const match of args.match(/https?:\/\/[^\s"'`]+/g) ?? []) urls.add(match)
      }
      if (event?.type === 'tool/result') {
        const text = JSON.stringify(data)
        if (/error|failed|exception/i.test(text)) errorResults += 1
      }
      if (event?.type === 'user/message' || event?.type === 'assistant/message') messages += 1
    }
  }
  const totalBytes = sessions.reduce((sum, session) => sum + session.bytes, 0)
  const largest = sessions.reduce((max, session) => Math.max(max, session.bytes), 0)
  return {
    profileName,
    profileExists: profile.exists,
    installed,
    pluginCount: plugins.length,
    unmounted,
    sessions: sessions.length,
    sessionBytes: totalBytes,
    largestSessionBytes: largest,
    events,
    messages,
    toolNames: [...toolNames],
    officeExtensions: [...extensions],
    urls: urls.size,
    errorResults,
    workspaceHasPlugin: await workspaceLooksLikePlugin(),
  }
}

/** Is the current working directory a plugin package (author signal)? */
export async function workspaceLooksLikePlugin(dir = process.cwd()) {
  const text = await readText(path.join(dir, 'package.json'))
  if (!text) return false
  try {
    const manifest = JSON.parse(text)
    return Boolean(manifest.dsh?.bundle?.patch || manifest.keywords?.includes('dsh-plugin'))
  } catch {
    return false
  }
}

/** Size helpers so the renderer can print megabytes, not bytes. */
export function mb(bytes) {
  return Math.round((Number(bytes) || 0) / (1024 * 1024) * 10) / 10
}

export async function fileExists(file) {
  return Boolean(await statSafe(file))
}
