# 该装哪个（Right Pick）— 按你真正在干的事，只推三个

几万个插件的注册表不是发现工具，而是决策税。该装哪个读本机信号：装了什么、什么装上了却没挂载、哪些工具结果失败了、会话有多长、你是不是整天在处理办公文件或核对引用，然后最多推荐三个插件，每个都附上"凭什么推它"的本地证据。

## 安装

```bash
dsh plugin --profile web add @liuhange/dsh-pick
```

装好之后直接用一句话问，或者敲斜杠命令：

- `/pick`  在命令行里获取推荐
- 或者直接说需求，让模型调用工具

## 它给你什么

- 硬上限三个：列表再长就是把你原来的问题还给你。
- 每个推荐都写明触发的本地信号，推错了也能追。
- 完全在本机计算：不要账号、不发遥测、没有付费排名。
- `pick_explain` 会说明其他候选为什么被排除。

## 模型可调用的工具

| 工具 | 作用 | 风险 |
| --- | --- | --- |
| `pick_recommend` | 最多三个插件，并给出各自的依据 | R0 read-only |
| `pick_explain` | 某个插件被选中或被排除的原因 | R0 read-only |

## 你可以敲的命令

| 命令 | 作用 |
| --- | --- |
| `/pick` | 在命令行里获取推荐 |
| `/pick-why` | 解释其中一条 |

## 实际输出长这样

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

## 兼容性

- `dsh` >= 0.2.2-rc.5 < 0.3.0，实测版本 0.2.2-rc.5；Node >= 20。
- 以 DSH bundle 形式发布（`dsh.bundle.patch` + `cordis.patch.yml`），`--dump-config` 里能看到 `# == @liuhange/dsh-pick` 这一层。
- MIT。不要账号、不发遥测、没有后端、也不要求自己的 API key：用 DSH 已配好的模型。

## 安全与数据

在本机读 profile 清单与会话日志来计算信号。任何内容不出本机，也没有任何推荐可以被买。

## 限制

它只能从自己认识的插件里推荐（即这一套），不会把你指向体系之外的插件。信号是代理指标：工具结果失败说明可能需要报错帮助，但你也可能早已知原因。

---

[English README](./README.md) · 其他插件：[dsh-doctor](../dsh-doctor) 等本套十件
