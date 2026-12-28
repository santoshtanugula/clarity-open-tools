import { services } from 'blood-native'
import 'blood-native/entry'

// The game itself is in Blood (src). This file does what only the browser can: it draws the
// receipt as a picture and opens the ways to share it.

const HOME = 'https://clarity-open-tools.lovable.app/last-the-month'
const [W, H] = [1080, 1350]
const [INK, PAPER, SOFT, RED, GREEN] = ['#20123a', '#ffffff', '#64587a', '#b3122f', '#0b6b3a']
const FACE = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif'
const rupees = (n) => `${n < 0 ? '−' : ''}₹${Math.abs(n).toLocaleString('en-IN')}`
const signed = (n) => (n < 0 ? `−${-n}` : `${n}`)

const linkOf = (s) => `${HOME}?m=${s.month}&d=${s.day}&h=${s.hearts}&l=${s.money}${s.picks ? `&p=${s.picks}` : ''}`
const wordsOf = (s) =>
  `${s.lasted ? `I made it to day 30 in Last the month, a first salary game, with ${signed(s.hearts)} hearts and ${rupees(s.money)} left.` : `I went broke on day ${s.day} in Last the month, a first salary game.`} Same month${s.picks ? ' and picks' : ''}, your turn:`

/** Everything on the picture comes from the game that was just played. */
function draw(s) {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const c = canvas.getContext('2d')
  const text = (value, x, y, size, weight, color, align = 'left') => {
    c.font = `${weight} ${size}px ${FACE}`
    c.fillStyle = color
    c.textAlign = align
    c.fillText(value, x, y)
  }
  c.fillStyle = s.lasted ? '#6fe3a1' : '#ff7a66'
  c.fillRect(0, 0, W, H)
  text(s.headline, 72, 150, 92, 900, INK)
  text(s.verdict, 72, 214, 38, 600, INK)

  const [x, y, w, bottom] = [72, 270, W - 144, 1150]
  c.fillStyle = PAPER
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x + w, y)
  c.lineTo(x + w, bottom)
  const tooth = w / 36
  for (let i = 36; i > 0; i--) {
    c.lineTo(x + (i - 0.5) * tooth, bottom + 16)
    c.lineTo(x + (i - 1) * tooth, bottom)
  }
  c.closePath()
  c.fill()
  const [left, right] = [x + 48, x + w - 48]
  const rows = [{ label: s.first, cost: s.start }, ...s.rows]
  const step = Math.min(60, (s.picked ? 570 : 600) / rows.length)
  const size = Math.min(34, step * 0.62)
  let at = y + 34
  if (s.picked) {
    at += 30
    text(s.picked, left, y + 52, 28, 700, SOFT)
  }
  for (const row of rows) {
    at += step
    const color = row.cost < 0 ? GREEN : INK
    text(row.label, left, at, size, 500, color)
    text(row.cost < 0 ? `+${rupees(-row.cost)}` : rupees(row.cost), right, at, size, 700, color, 'right')
  }
  c.fillStyle = INK
  c.fillRect(left, 930, right - left, 4)
  text(s.lasted ? 'Left over' : 'Short by', left, 1008, 44, 700, INK)
  text(rupees(Math.abs(s.money)), right, 1012, 76, 900, s.lasted ? INK : RED, 'right')
  text('Hearts', left, 1092, 44, 700, INK)
  text(`♥ ${signed(s.hearts)}`, right, 1094, 64, 900, INK, 'right')
  text(`Best possible this month: ♥ ${s.best}`, left, 1132, 26, 500, SOFT)

  c.fillStyle = INK
  c.fillRect(0, H - 146, W, 146)
  text('Can you last the month?', 72, H - 78, 52, 800, PAPER)
  text(HOME.replace('https://', ''), 72, H - 32, 29, 500, PAPER)
  return new Promise((done) => canvas.toBlob(done, 'image/png'))
}

let url = ''

async function show(summary) {
  const box = document.getElementById('share')
  const part = (name) => box.querySelector(`[data-part="${name}"]`)
  const say = (words) => (part('status').textContent = words)
  const link = linkOf(summary)
  const words = wordsOf(summary)
  const blob = await draw(summary)
  URL.revokeObjectURL(url)
  url = URL.createObjectURL(blob)
  const file = new File([blob], 'last-the-month.png', { type: 'image/png' })
  part('picture').src = url
  part('picture').alt = `${summary.headline}. ${rupees(Math.abs(summary.money))} ${summary.lasted ? 'left over' : 'short'}, ${summary.hearts} hearts.`
  part('save').href = url
  part('linkedin').href = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(link)}`
  part('whatsapp').href = `https://wa.me/?text=${encodeURIComponent(`${words} ${link}`)}`
  const native = Boolean(navigator.canShare?.({ files: [file] }))
  part('native').hidden = !native
  part('native').onclick = async () => {
    try {
      await navigator.share({ files: [file], text: `${words} ${link}` })
    } catch (error) {
      if (error.name !== 'AbortError') say('Sharing did not work here. Hold the picture to save it.')
    }
  }
  part('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(`${words} ${link}`)
      say('Copied. Paste it in your post.')
    } catch {
      say(link)
    }
  }
  part('close').onclick = () => box.close()
  say('')
  box.showModal()
}

function say(words) {
  document.getElementById('announced').textContent = words
}

services.add('receipt', { show, say })
