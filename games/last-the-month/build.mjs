// Writes the browser version of the game to public/games/last-the-month.
import { execFileSync } from 'node:child_process'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const here = import.meta.dirname
const out = join(here, '../../public/games/last-the-month')
rmSync(out, { recursive: true, force: true })
execFileSync('npx', ['blood-native', 'export', out], { cwd: here, stdio: 'inherit' })
const page = join(out, 'index.html')
const html = readFileSync(page, 'utf8')
  .replace(/<title>.*?<\/title>/, '<title>Last the month</title>')
  .replace('<body>', () => `<body>\n${readFileSync(join(here, 'shell.html'), 'utf8')}`)
writeFileSync(page, html)
