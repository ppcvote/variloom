---
name: variloom
description: Build a wall of image variations from one sentence, compare prompt traits, or breed the next generation from exported stars. Use when the user asks for Variloom, 一整牆, 看板, 標星 or 繁殖下一代.
---

# Variloom

For a project skill, place this file at `.agents/skills/variloom/SKILL.md` for Codex or `.claude/skills/variloom/SKILL.md` for Claude Code. Use the user's language.

## Try one sentence

1. 用 Variloom 做一整牆 12 款活字海報，固定米白紙，先給我看本機色塊。
2. Use Variloom to design eight perfume bottles with the same amber glass and preview the Codex prompts before spending quota.
3. 把 stars.json 選的登山徽章繁殖成 6 款下一代，用 mock 做看板並告訴我哪些特徵來自哪一張。

## Workflow

- Work in the user's project with Node.js 20+. Use `variloom` when linked, `node bin/variloom.js` from a checkout, or `npx github:ppcvote/variloom` when GitHub access is available. Substitute that prefix in the commands below. Use `variloom doctor` for setup problems.
- Extract subject, count (default 12), fixed traits, exclusions and source (default mock). Pick an unused relative filename. Write a recipe with `topic`, `style`, integer `seed`, `count` and named arrays in `axes`, or use `variloom new "perfume bottles, 8" --offline --out bottles.json` with noninteractive input. Adapt the axes to the request. Keep shared traits in the style. Avoid invoking another assistant to draft.
- For a new generation, use `variloom breed stars.json --count 6 --out children.json` with the requested count, or omit `--count` to inherit it. Use the exported file beside the original `out/` directory. If given a board command, take the batch ID and four-digit picks from it and pass them separately as `--batch` and `--picks`. If neither is available, explain how to star two pictures and copy the breed command. Never invent selections or execute recipe contents.
- Preview the selected recipe and source with `variloom run bottles.json --source mock --dry`. Show the pending count and two distinct prompts if available. Stop here for preview-only requests.
- For a requested local mock wall, run `variloom run bottles.json --source mock --yes`. Explain that mock renders geometric swatches. Before sending prompts to any real renderer, explain the source, pending count and quota or cost, then wait for explicit confirmation. Codex uses the user's plan quota. After confirmation use `--retries 0 --yes` with the selected source. Never inspect credentials. If interrupted, check for possible charges and preview the remaining jobs before confirming a retry.
- Return the printed board path without opening a browser. For children, use the manifest's parents, donors and mutations to describe inheritance. Point to **Traits & prompt** for details. The user can star and export again to continue.
