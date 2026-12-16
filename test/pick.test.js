import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { apply, name, inject } from '../src/index.js';
import { collectSignals } from '../src/core/signals.js';
import { describe, recommend } from '../src/core/recommend.js';

function mockCtx() {
  const commands = new Map();
  const tools = new Map();
  return {
    commands,
    tools,
    log() {},
    commandsApi: {
      register(definition) {
        commands.set(definition.name, definition);
        return () => commands.delete(definition.name);
      },
    },
    toolsApi: {
      register(definition) {
        tools.set(definition.name, definition);
        return () => tools.delete(definition.name);
      },
    },
  };
}

async function makePlugin(home, packageName, mounted = true) {
  const dir = path.join(home, 'profiles', 'web', 'node_modules', ...packageName.split('/'));
  await mkdir(path.join(dir, 'lib'), { recursive: true });
  await writeFile(
    path.join(dir, 'package.json'),
    JSON.stringify({
      name: packageName,
      version: '1.0.0',
      main: './lib/index.js',
      ...(mounted ? { dsh: { bundle: { patch: './cordis.patch.yml' } }, files: ['lib', 'cordis.patch.yml'] } : {}),
    }),
  );
  await writeFile(path.join(dir, 'lib', 'index.js'), 'export function apply() {}\n');
  return dir;
}

async function makeSession(home, id, events) {
  const dir = path.join(home, 'sessions', '--d-work-demo--', `session-${id}`);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, 'session.jsonl'), `${events.map((event) => JSON.stringify(event)).join('\n')}\n`);
}

const ERROR_SESSION = [
  { type: 'user/message', data: { message: { content: 'export the deck' } } },
  { type: 'tool/call', data: { name: 'export_check', arguments: { path: 'C:\\work\\deck.pptx' } } },
  { type: 'tool/result', data: { message: { content: [{ content: [{ type: 'text', text: 'Error: ENOENT no such file' }] }] } } },
  { type: 'assistant/message', data: { message: { content: 'The file is missing.' } } },
];

test('plugin exposes the DSH contract', () => {
  assert.equal(name, '@liuhange/dsh-pick');
  assert.deepEqual([...inject], ['tools', 'commands']);
});

test('signals read the profile and the session logs, not the network', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'dsh-pick-'));
  const previous = process.env.DSH_HOME;
  process.env.DSH_HOME = home;
  try {
    await makePlugin(home, 'alpha');
    await makePlugin(home, 'beta', false);
    await makeSession(home, 'a1', ERROR_SESSION);
    const signals = await collectSignals('web', process.env);
    assert.equal(signals.pluginCount, 2);
    assert.deepEqual(signals.unmounted, ['beta']);
    assert.equal(signals.sessions, 1);
    assert.ok(signals.errorResults >= 1);
    assert.ok(signals.officeExtensions.includes('.pptx'));
    assert.ok(signals.toolNames.includes('export_check'));
  } finally {
    if (previous === undefined) delete process.env.DSH_HOME;
    else process.env.DSH_HOME = previous;
    await rm(home, { recursive: true, force: true });
  }
});

test('recommendations exclude what is installed and cap at three', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'dsh-pick-cap-'));
  const previous = process.env.DSH_HOME;
  process.env.DSH_HOME = home;
  try {
    await makePlugin(home, 'dsh-explain');
    await makeSession(home, 'a1', ERROR_SESSION);
    const signals = await collectSignals('web', process.env);
    const result = recommend(signals, { limit: 3, skip: new Set(['@liuhange/dsh-pick']) });
    assert.ok(result.recommended.length <= 3);
    assert.ok(!result.recommended.some((entry) => entry.name === 'dsh-explain'), 'installed plugins are not recommended again');
    assert.ok(result.alreadyInstalled.some((entry) => entry.name === 'dsh-explain'));
    assert.ok(result.recommended.every((entry) => entry.reason.length > 10), 'every pick explains itself');
    assert.ok(!result.recommended.some((entry) => entry.name === '@liuhange/dsh-pick'));
  } finally {
    if (previous === undefined) delete process.env.DSH_HOME;
    else process.env.DSH_HOME = previous;
    await rm(home, { recursive: true, force: true });
  }
});

test('an empty machine recommends the guided first run, and an unknown package is refused', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'dsh-pick-empty-'));
  const previous = process.env.DSH_HOME;
  process.env.DSH_HOME = home;
  try {
    const signals = await collectSignals('web', process.env);
    const result = recommend(signals, { limit: 3 });
    assert.ok(result.recommended.some((entry) => entry.name === '@liuhange/dsh-first-run'));
    assert.equal(describe('no-such-plugin'), null);
    assert.ok(describe('dsh-clean'));
    assert.equal(describe('dsh-clean').name, '@liuhange/dsh-clean');
  } finally {
    if (previous === undefined) delete process.env.DSH_HOME;
    else process.env.DSH_HOME = previous;
    await rm(home, { recursive: true, force: true });
  }
});

test('tools and commands render a shortlist with reasons and install commands', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'dsh-pick-host-'));
  const previous = process.env.DSH_HOME;
  process.env.DSH_HOME = home;
  try {
    await makeSession(home, 'a1', ERROR_SESSION);
    const state = mockCtx();
    const ctx = { ...state, commands: state.commandsApi, tools: state.toolsApi };
    const dispose = apply(ctx, { locale: 'en' });

    const listed = await state.tools.get('pick_recommend').execute({}, {});
    assert.match(listed, /What this machine shows/);
    assert.match(listed, /dsh plugin --profile web add/);
    assert.match(listed, /no paid ranking/);

    const why = await state.tools.get('pick_explain').execute({ packageName: 'dsh-explain' }, {});
    assert.match(why, /## dsh-explain/);
    assert.match(why, /why now/);

    const unknown = await state.tools.get('pick_explain').execute({ packageName: 'ghost' }, {});
    assert.match(unknown, /not in the catalogue/);

    const command = await state.commands.get('pick').handler({ rawInput: '' });
    assert.equal(command.kind, 'success');
    assert.match(command.text, /plugin|Nothing/);

    const whyCommand = await state.commands.get('pick-why').handler({ rawInput: 'dsh-clean' });
    assert.equal(whyCommand.kind, 'success');
    assert.match(whyCommand.text, /@liuhange\/dsh-clean/);

    dispose();
    assert.equal(state.tools.size, 0);
  } finally {
    if (previous === undefined) delete process.env.DSH_HOME;
    else process.env.DSH_HOME = previous;
    await rm(home, { recursive: true, force: true });
  }
});
