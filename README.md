# Right Pick — three plugins for what you actually do, not thirty-six thousand

A registry with tens of thousands of plugins is not a discovery tool, it is a decision tax. Right Pick reads local signals — what is installed, what never mounted, which tool results failed, how long your sessions are, whether you touch office files or spend the day on citations — and recommends at most three plugins, each with the local evidence that earned it.

## Install

```bash
dsh plugin --profile web add @liuhange/dsh-pick
```

Then just ask in plain language, or run the slash command:

- `/pick`  recommend from the command line
- or ask in words and let the model pick the tool

## What it gives you

- At most three picks, hard limit: a longer list is the same problem you came with.
- Each pick states the local signal behind it, so a wrong recommendation is debuggable.
- Runs entirely on your machine: no account, no telemetry, no paid placement.
- `pick_explain` shows why the other candidates were dropped.

## Tools the model can call

| Tool | What it does | Risk |
| --- | --- | --- |
| `pick_recommend` | at most three plugins with the evidence for each | R0 read-only |
| `pick_explain` | why a plugin was picked or dropped | R0 read-only |

## Commands you can type

| Command | What it does |
| --- | --- |
| `/pick` | recommend from the command line |
| `/pick-why` | explain one entry |

## What you actually see

```text
What this machine shows (profile verify-pick)
- 1 plugin(s) installed
- 8 session(s), 0.1 MB of logs
- 3 tool result(s) that look like failures

2 plugin(s) for what you actually do — no more than three:

| plugin | why now | what it unlocks today |
| --- | --- | --- |
| dsh-explain | 3 tool result(s) in your recent sessions look like failures | turns the next failing command into a cause and a fix |
| dsh-run-story | your recent sessions are long enough (83 events) | exports one session as a redacted page |
```

## Compatibility

- `dsh` >= 0.2.2-rc.5 < 0.3.0, tested on 0.2.2-rc.5. Node >= 20.
- Ships as a DSH bundle (`dsh.bundle.patch` + `cordis.patch.yml`), so `--dump-config` shows a `# == @liuhange/dsh-pick` layer.
- MIT. No account, no telemetry, no backend, and no API key of its own: it uses the model DSH already has.

## Safety and data

Reads your profile manifest and session logs locally to compute the signals. Nothing leaves the machine, and no recommendation can be bought.

## Limits

It can only recommend from the plugins it knows about (this suite), so it will not point you at a plugin outside it. Signals are proxies: failing tool results suggest you need error help, but you may already know why they failed.

---

[中文说明](./README.zh.md)
