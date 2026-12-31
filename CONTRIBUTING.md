# Contributing to Variloom

Use Node.js 20 or later. The CLI and tests use Node's built-in modules. From a checkout, try a complete local run.

```sh
npm test
node bin/variloom.js run examples/perfume.json --dry
node bin/variloom.js run examples/perfume.json --source mock --yes
```

Open the printed board locally, star two images, reload and export. Save the selection as `stars.json` beside `out/`. Use a fresh output name if `children.json` exists.

```sh
node bin/variloom.js breed stars.json --out children.json
node bin/variloom.js run children.json --source mock --yes
```

Check the parent numbers against the first board. For board changes, check both themes, narrow widths, keyboard navigation and a browser with storage disabled. Keep all assets inline and avoid remote requests.

## Sending changes

- Describe the user-visible problem, what changed and the checks you ran. Include your OS and Node version for platform-specific issues.
- Add a regression test in `test/`. Use simulated responses for provider tests. Tests should work without accounts, network access or billable calls.
- For a recipe, contribute original material, use distinct values on each axis and verify the requested count with `--dry`. Update both READMEs when commands or examples change.
- Keep credentials, private prompts, personal settings, generated boards and batch files out of issues and pull requests. Use a small public-safe example to reproduce a problem.
