#!/usr/bin/env bun

/**
 * Version lockstep with RANDSUM/randsum
 *
 * Usage: bun run check:version           # fail when out of step
 *        bun run check:version -- --fix  # move to the main repo's major.minor
 *
 * All of RANDSUM's npm packages share their major and minor version: 11.1.x of
 * @randsum/ui goes with 11.1.x of roller, games, mcp and discord. Only the
 * patch differs between them. Roller, games, mcp and discord release together
 * from RANDSUM/randsum, so the newest @randsum/roller on npm sets the pair.
 *
 * - UI behind (roller 11.2.0, UI 11.1.4): `--fix` sets UI to 11.2.0 and its
 *   roller and games ranges to ^11.2.0. Commit it with a CHANGELOG entry and
 *   merge, and the release workflow publishes it.
 * - UI ahead (a UI feature wants 11.3.0 while roller is on 11.2.x): release
 *   the minor from RANDSUM/randsum first, then follow it here.
 *
 * Exit codes: 0 — in step (or fixed); 1 — out of step.
 */

import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const PACKAGE = join(import.meta.dir, '..', 'package.json')
const text = readFileSync(PACKAGE, 'utf8')
const manifest: { version: string; dependencies: Record<string, string> } = JSON.parse(text)

const response = await fetch('https://registry.npmjs.org/@randsum/roller/latest')
const roller: { version: string } = await response.json()

const pair = (version: string): string => version.split('.').slice(0, 2).join('.')
const own = pair(manifest.version)
const main = pair(roller.version)
const range = `^${main}.0`

const deps = ['@randsum/roller', '@randsum/games'] as const
const stale = deps.filter(name => manifest.dependencies[name] !== range)

if (own === main && stale.length === 0) {
  console.log(`@randsum/ui ${manifest.version} is in step with roller ${roller.version}.`)
  process.exit(0)
}

const [ownMajor = 0, ownMinor = 0] = own.split('.').map(Number)
const [mainMajor = 0, mainMinor = 0] = main.split('.').map(Number)
const ahead = ownMajor > mainMajor || (ownMajor === mainMajor && ownMinor > mainMinor)
if (ahead) {
  console.error(
    `@randsum/ui ${manifest.version} is ahead of roller ${roller.version}. Release ${own}.0 from RANDSUM/randsum first: every package shares its major and minor.`
  )
  process.exit(1)
}

if (process.argv.includes('--fix')) {
  if (own !== main) manifest.version = `${main}.0`
  for (const name of deps) manifest.dependencies[name] = range
  writeFileSync(PACKAGE, `${JSON.stringify(manifest, null, 2)}\n`)
  console.log(`@randsum/ui is now ${manifest.version}, on roller and games ${range}.`)
  process.exit(0)
}

console.error(
  `@randsum/ui ${manifest.version} is behind roller ${roller.version} (or its ranges are not ${range}). Run \`bun run check:version -- --fix\`, add a CHANGELOG entry and commit.`
)
process.exit(1)
