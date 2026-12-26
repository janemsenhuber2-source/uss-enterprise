// Plays with a simulated gamepad only: menu, walking, seats, warp and pause.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
const server = await createServer({
  server: { port: 5185, host: '127.0.0.1', hmr: false },
  logLevel: 'error',
})
await server.listen()
const errors = []
const page = await browser.newPage({ viewport: { width: 800, height: 520 } })
page.on('pageerror', (e) => errors.push(e.message))
await page.addInitScript(() => {
  const pad = {
    connected: true,
    mapping: 'standard',
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    rumbles: 0,
    vibrationActuator: { playEffect: async () => pad.rumbles++ },
  }
  window.pad = pad
  navigator.getGamepads = () => [null, pad]
  localStorage.setItem('first-light.story', '{"mission":1}')
})
await page.goto(server.resolvedUrls.local[0])
await page.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 90000 })
const set = (i, on) => page.evaluate(([i, on]) => Object.assign(window.pad.buttons[i], { pressed: on, value: Number(on) }), [i, on])
const press = async (i, wait = 350) => {
  await set(i, true)
  await page.waitForTimeout(200)
  await set(i, false)
  await page.waitForTimeout(wait)
}
const stick = (...axes) => page.evaluate((axes) => (window.pad.axes = axes), axes)
const text = (id) => page.locator(id).innerText()

// The cross reaches the second button of the title screen.
await press(13)
await press(13)
for (let i = 0; i < 3 && (await page.evaluate(() => document.activeElement.id)) !== 'enterBridge'; i++) await press(13)
await press(0, 1200)
assert(await page.evaluate(() => !document.getElementById('experience').inert), 'A enters the bridge')
await press(1, 2600)
assert.equal(await page.locator('#goStation kbd').innerText(), 'Y', 'Hints name the buttons of the pad')
await stick(0, -1, 0, 0)
await page.waitForTimeout(2500)
await stick(0, 0, 0, 0)
await press(3, 800)
assert(await page.locator('#course').isVisible(), 'Y takes the captain’s chair')
await press(5)
await press(0, 800)
assert(await page.locator('#transit').isVisible(), 'A engages the plotted course')
await press(9, 600)
assert(await page.evaluate(() => document.getElementById('pauseMenu').open), 'The menu button pauses')
await page.evaluate(() => (document.getElementById('settings').open = true))
await page.locator('#mixer input').last().focus()
await press(14)
assert.equal(await page.locator('#mixer b').last().innerText(), '90 %', 'The cross moves a slider')
await press(12)
assert(await page.evaluate(() => document.activeElement === document.querySelector('#mixer input')), 'and leaves it again')
await press(1)
assert(await page.evaluate(() => document.getElementById('pauseMenu').open && !document.getElementById('settings').open), 'B goes back one step')
await press(9, 600)
assert(await page.evaluate(() => !document.getElementById('pauseMenu').open), 'and resumes')
await page.waitForFunction(() => document.querySelector('#mission strong').textContent === 'Scan the buoy', null, { timeout: 60000 })
await press(3, 700)
await set(0, true)
await page.waitForFunction(() => document.querySelector('#mission strong').textContent === 'Defend the ship', null, { timeout: 30000 })
await set(0, false)
await press(3, 700)
assert((await text('#console header')).includes('Tactical'))
assert.equal(await page.locator('#tools .ready kbd, #tools button:first-child kbd').first().innerText(), 'A', 'Every console names the buttons')
await press(2)
assert(!(await page.evaluate(() => document.querySelector('#condition .shield').classList.contains('down'))), 'X raises the shields')
await page.waitForFunction(() => window.pad.rumbles > 0, null, { timeout: 60000 })
await press(15, 700)
assert((await text('#console header')).includes('Helm'))
await press(12)
assert((await text('#console output')) === '25%', 'The cross sets the speed')
await press(1, 700)
assert(!(await page.locator('#console').isVisible()), 'B stands up')
await page.keyboard.press('Shift')
assert.equal(await page.locator('#goStation kbd').innerText(), 'Q', 'The keyboard gets its hints back')
await page.keyboard.press('Slash')
await page.waitForTimeout(300)
assert((await page.locator('#help').isVisible()) && !(await page.locator('#mission strong').isVisible()), 'The list of controls is not covered')
assert.deepEqual(errors, [])
await browser.close()
await server.close()
console.log('Gamepad menu, walking, seats, warp, combat and hints passed')
