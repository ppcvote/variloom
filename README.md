# Variloom

Describe a collection in one sentence, see a wall of variations, then star two images to breed the next generation. [繁體中文](README.zh-TW.md)

Free and MIT licensed. No Codex? You can still try it. Variloom draws geometric tiles on your computer so you can walk through the whole flow. When you use Codex for real images, your prompts go to Codex and count against your plan quota.

![Forty Taiwanese heritage tiles in one consistent style](docs/hero.jpg)

Forty tiles from [one recipe](examples/tiles.json), generated with `--source codex`. Same glaze, same light, no two alike.

| One sentence | One wall | Pick two | Next generation |
| --- | --- | --- | --- |
| “Perfume bottles, 8” | Compare glass, shape and stopper | Star two frosted bottles with different silhouettes | Keep the frost and mix the shapes and stoppers |

## Run from GitHub

Install Node.js 20+ and Git, then open a terminal in the folder where you want the files. On Windows, type `cmd` in the File Explorer address bar and press Enter. Variloom is not published on npm.

```sh
npx github:ppcvote/variloom
```

1. At **What would you like a wall of?**, type `perfume bottles, 8`. Omit the count for 12. The recipe is saved locally. If Codex is signed in, review the pending count and plan quota notice. Type `y` to send prompts to Codex. Enter or no detected login gives you local geometric mock tiles to try the workflow. For real images, install the Codex CLI and sign in first.
2. Open the printed `out/<batch>/board.html`. `<batch>` is a folder name made for you. Find the file in your file manager and double-click it to open it in your browser. Click an image to enlarge, use ← and → to compare visible images, then Esc to return. Click ☆ on an image to star it, and star at least two. The browser saves stars per batch when local storage is available.

![Two stars on the first wall](docs/gen1.jpg)

These tiles came from Codex. In mock mode you will see geometric shapes instead.

3. Click **Copy breed command** and paste it into your terminal in the folder containing `out/`, then press Enter. It includes your picks and writes `next.json`. If it says the file exists, add `--out another.json` to the end and use that name below. Run the following command to see the children. If you are signed in to Codex, change `mock` to `codex` for real images and confirm the new count.

```sh
npx github:ppcvote/variloom run next.json --source mock
```

4. The second generation gets its own board. Open the newly printed path. Refreshing the first board will not show it. Each child shows its parents’ thumbnails and numbers. Expand **Traits & prompt** to trace each choice.

![Second generation with parents shown below each image](docs/gen2.jpg)
![From a sentence to a second generation](docs/demo.gif)

The HTML includes images and prompts. You can view it offline on its own. Check its contents before sharing. Keep the original files and manifest for resuming or breeding.

## How traits mix

The palette stays fixed if every parent shares it. Other axes mix the chosen values. A mutation can introduce one previously unselected value from the original recipe on an axis where the parents differ. The target is about 15% of children, rounded up when possible. A small family may have only a mutation available. Exact parent copies are removed and exclusions still apply. If choices run out, the batch shrinks. Select parents with differences on several axes for room to mix.

Open **Traits & prompt** for the donor number beside each trait, ✦ for a mutation and a tree of batch and image IDs. A child may draw from several parents. Repeat **Copy breed command** on the new board to continue. You can also use **Export stars** for a backup. Put the latest `stars.json` beside `out/` and run `npx github:ppcvote/variloom breed stars.json --out third.json`. This mixes prompt traits. Pixel content and model behavior remain up to the renderer.

## More walls

![Twelve paper-cut city skylines](docs/skyline.jpg)

[Paper skyline](examples/skyline.json), 12 images.

![Sixteen cats with jobs](docs/cats.jpg)

[Cats at work](examples/cats.json), 16 images. Every image here came straight from the tool, uncurated.

## Commands

For the commands below, replace `variloom` with `npx github:ppcvote/variloom`. Optional `npm link` makes the `variloom` command available from your checkout. You can always substitute `node bin/variloom.js` from the repository root. Use a trusted working directory. All project file arguments are relative to it. Both slash styles work. New recipes never overwrite existing files.

| Command | Behavior |
| --- | --- |
| `variloom doctor [--port 8188]` | Check Node, the Codex CLI and a local ComfyUI server without generating images. |
| `variloom new "forest stamps, 24" [--out recipe.json] [--offline]` | Ask a local Codex CLI for a style and axes, or Claude Code if Codex is absent. Your subject can reach that service and use its quota. A missing or unusable assistant falls back to template questions. `--offline` skips both. Noninteractive input accepts defaults. |
| `variloom run [recipe.json] [--source mock] [--jobs 2] [--retries 1]` | Generate one image per selected prompt. Choose 1 to 32 workers and 0 to 5 retries per invocation. Batches and any non-mock run require confirmation. `--yes` confirms in advance. |
| `variloom run examples/tiles.json --dry` | Print the pending prompts, seeds and count without writing or generating. Use the intended source to see that source's progress. |
| `variloom breed stars.json [--count N] [--seed N] [--out next.json]` | Write a recipe using the original count and incremented seed by default. |
| `variloom breed --batch ID --picks "0001,0002"` | Use the batch and image numbers copied from a board. The same optional flags apply. If the file exists, add `--out another.json` and run that file. |

After a failure, repeat the same run. The recipe, expanded jobs, source and relevant source configuration identify the batch. Changing them can start a separate batch. Each completed file and its digest are recorded in `manifest.json`. Missing or damaged images are eligible again. Quota signals stop new work, with active jobs allowed to finish. Completed images appear on a partial board. A request interrupted before the image reaches disk may already have cost credits. Check the provider first. Run only one invocation per batch at a time.

## Recipes

Try [letterpress posters](examples/letterpress.json) for type and ink, [perfume bottles](examples/perfume.json) for glass and light, or [hiking badges](examples/badges.json) for embroidered landscapes. Enter one of those subjects at the first prompt, or download the JSON into your working folder to edit it. See also [Taiwanese tiles](examples/tiles.json), [paper skyline](examples/skyline.json) and [cats at work](examples/cats.json).

Eight more to edit. So far their format has only been checked with `--dry`, not rendered with a real tool. In English: [coffee bag stickers](examples/coffee-bag-stickers.json), [mineral specimens](examples/mineral-specimens-grid.json), [verb flashcards](examples/everyday-verb-flashcards.json) and [Valentine wax seals](examples/valentines-wax-seals.json). In Traditional Chinese: [bakery menu drawings](examples/bakery-menu-drawings.json), [tea cups](examples/ceramic-tea-cups.json), [leaf cards](examples/botanical-leaf-cards.json) and [2027 Year of the Goat paper cuttings](examples/lny-2027-window-cutouts.json).

```json
{
  "topic": "Seed library labels",
  "style": "{{print umber}}. Frontal view on a plain field.",
  "count": 3,
  "seed": 17,
  "fragments": {
    "ink": { "params": ["tone"], "text": "{{$tone}} ink" },
    "print": { "params": ["color"], "text": "Woodcut in {{ink $color}}" }
  },
  "axes": {
    "plant": ["flax", {"value": "poppy", "weight": 2}],
    "frame": ["oval", "rectangle"]
  },
  "exclude": [{"plant": "flax", "frame": "oval"}]
}
```

- `topic` and `style` stay fixed. Each axis contributes one labeled line. Use 1 to 12 axes with 1 to 128 distinct rendered values each. Names start with a letter or underscore and may include digits or hyphens. `count` ranges from 1 to 1000. Use an integer `seed`.
- A fragment takes whitespace-separated arguments. `{{$tone}}` inserts a parameter, and `{{ink $color}}` forwards one. Fragments also work in axis values. Each exclusion forbids all its entries occurring together. Match the raw value before expansion.
- A positive `weight` up to 1000 biases choice, with 1 as the default. The sampler rewards unseen values, then unfamiliar axis pairs. Large spaces use a bounded, seeded candidate pool. Neither complete coverage nor a fixed frequency is guaranteed. Identical inputs and version reproduce the prompts and job seeds. Image generation can vary.
- `family` is written by `breed`. A recipe cannot select a renderer, run a command or specify a destination. Review imported prompts with `--dry` before sending them to an assistant or renderer.

## Connect a renderer

**Verified with a signed-in Codex account** on Windows using `codex-cli 0.180.0` and `--source codex`. Four batches of 8, 6, 6 and 6 images completed with 2 to 3 workers in about 2 to 3 minutes per batch. Breeding two picks produced a second generation with correct parent labels. These are observations from those runs. Timing and quota use may vary.

**ComfyUI and command have not been tested with live renderers.** Start with a one-image recipe, `--jobs 1 --retries 0` and a dry run. External tools have their own permissions, billing and storage.

**Codex** uses `--source codex` and your signed-in local `codex app-server`. It requests a read-only thread with the shell tool disabled. Use a trusted CLI setup and review enabled extensions. Variloom never reads credentials. It consumes the built-in tool's completed `imageGeneration` item, accepting inline image bytes or a matching local `savedPath`. A file ID alone, a remote path, text-only output or an incompatible CLI stops the batch. There is no assumed CLI image output flag. See the [App Server protocol](https://developers.openai.com/codex/app-server/) and [image item schema](https://github.com/openai/codex/blob/main/codex-rs/app-server-protocol/schema/typescript/ImageGenerationItem.ts).

**ComfyUI and command** read only their own section of a personal `.variloom.json` in your user home. Create it yourself. Never install settings, workflows or executables from an untrusted recipe. This example uses placeholder paths and node IDs.

```json
{
  "command": { "file": "/absolute/path/to/render", "args": ["--png"] },
  "comfyui": {
    "port": 8188,
    "workflow": "workflow.json",
    "prompt": ["6", "text"],
    "seed": ["3", "seed"],
    "output": "9"
  }
}
```

**ComfyUI** uses `--source comfyui`. Export your trusted API-format graph into the project. Use a batch size of one. Map the prompt and optional seed to `[node ID, input name]` pairs and choose an output node. The adapter submits to 127.0.0.1, polls history and retrieves the first image via the [local API](https://docs.comfy.org/development/comfyui-server/comms_routes). A workflow can perform its own operations and save files in ComfyUI.

**Command** uses `--source command`. Set an absolute executable path and a fixed argument array. On Windows use an executable such as `C:/tools/render.exe`. The executable must treat UTF-8 stdin as plain prompt data, write a single PNG, JPEG or WebP to stdout and send diagnostics to stderr. Exit 75 signals a pause. No shell or string interpolation is used.

## Development

See [Contributing](CONTRIBUTING.md) and the [changelog](CHANGELOG.md). Run `npm test`. No runtime or test packages are required. [MIT](LICENSE).

To work by voice or chat, copy [SKILL.md](skill/SKILL.md) to `.agents/skills/variloom/SKILL.md` for [Codex](https://developers.openai.com/codex/skills/) or `.claude/skills/variloom/SKILL.md` for [Claude Code](https://code.claude.com/docs/en/skills). Try “Use Variloom to preview 24 paper cities in mock, with the same sunset light.”
