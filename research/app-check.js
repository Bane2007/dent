// Walks the real app in a browser and fails loudly if a step breaks. With "npm run dev" running:
//   playwright-cli -s=check open http://localhost:5230 && playwright-cli -s=check resize 390 844
//   playwright-cli -s=check --raw run-code --filename=research/app-check.js
async page => {
  const home = page.url().split('?')[0], out = [], bad = [], { width, height } = page.viewportSize()
  const ok = (name, pass, note = '') => { out.push(`${pass ? 'ok  ' : 'FAIL'} ${name}${note === '' ? '' : ': ' + note}`) }
  const click = async s => { await page.waitForTimeout(450); await page.locator(s).first().click() }
  const h1 = async () => (await page.locator('#ui h1').innerText()).replace(/\s+/g, ' '), see = s => page.locator(s).first().waitFor({ timeout: 120000 })
  const car = () => page.mouse.click(...(width >= 900 ? [width * .63, height * .5] : [width / 2, height * .34])), dent = async () => { await page.waitForTimeout(1500); await car(); await see('#undo') }
  const dents = async () => { await click('#new'); await dent(); await click('.go'); await dent() }
  const pictures = async () => { await click('.go'); await see('.shots button') }, claim = async () => { await click('.shots button'); await see('#lie'); await click('.go'); await see('.who') }
  const small = () => page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetWidth && (b.offsetWidth < 44 || b.offsetHeight < 44)).map(b => b.innerText + ' ' + b.offsetWidth + 'x' + b.offsetHeight).join(', '))
  const fits = () => page.evaluate(() => { const r = document.querySelector('#ui').getBoundingClientRect(), a = document.querySelector('#home').getBoundingClientRect(), b = document.querySelector('nav').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && b.right <= innerWidth && a.right <= b.left && document.documentElement.scrollWidth <= innerWidth })
  const screen = async name => { await page.waitForTimeout(900); ok(name + ': targets 44px', !(await small()), await small()); ok(name + ': fits', await fits()) }
  const onError = e => bad.push(e.message), onConsole = m => m.type() === 'error' && bad.push(m.text()); page.on('pageerror', onError); page.on('console', onConsole)
  // Count the search workers that are alive.
  await page.addInitScript(() => { const W = Worker; window.live = new Set(); window.Worker = class extends W { constructor(...a) { super(...a); if (window.breakWorkers) setTimeout(() => this.dispatchEvent(new ErrorEvent('error'))); window.live.add(this) } terminate() { super.terminate(); window.live.delete(this) } } })
  // A story that cannot make the cars touch finishes at once, so after the example "searching" means more than none.
  const live = () => page.evaluate(() => window.live.size)
  try {
    await page.goto(home); await see('#new'); await screen('home')
    // A double tap on "Check a crash" must not also press a car type.
    await page.waitForTimeout(500); const b = await page.locator('#new').boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { clickCount: 2, delay: 40 }); await page.waitForTimeout(400); ok('double tap keeps Car', await page.locator('#type [aria-pressed=true]').innerText() === 'Car')
    await dent(); await screen('dents red'); await click('.go'); await dent(); await screen('dents yellow'); await click('#prev'); ok('Back keeps the red dent', await page.locator('#undo').count() === 1); await click('.go'); ok('and the yellow dent', await page.locator('#undo').count() === 1)
    await pictures(); await screen('pictures')
    for (const x of [.1, .4, .7]) for (const y of [.8, .9, .97]) await page.mouse.click(width * x, height * y); ok('tapping the road keeps the pictures', await page.locator('.shots').count() === 1)
    await claim(); await screen('claim'); ok('no network read before a driver is picked', !(await page.locator('.brain').count())); ok('three searches run', await live() === 3, await live())
    await click('#home'); await see('#on'); ok('leaving ends the searches', await live() === 0, await live()); await screen('home with a crash')
    await click('#on'); await see('.who'); await page.waitForTimeout(400); ok('Carry on restarts three searches', await live() === 3, await live())
    await click('#dots button'); await see('#deep'); ok('step 1 ends them too', await live() === 0, await live()); await click('.go'); await click('.go'); await see('#lie'); ok('positions were kept, no pictures again', true); await screen('positions'); await click('.go'); await see('.who')
    await click('.who button'); ok('no "0 crashes tried"', !/^0 /.test(await h1()), await h1()); ok('network read shown now', await page.locator('.brain').count() === 1)
    for (let last = -1, k = 0; k < 400 && !(await page.locator('.stamp').count()); k++) { const v = await page.locator('.bar').getAttribute('aria-valuenow', { timeout: 500 }).catch(() => null); if (v === null) break; if (+v < last) ok('progress never goes back', false, last + ' then ' + v); last = +v; await page.waitForTimeout(100) }
    await see('.stamp'); await screen('verdict'); ok('searches are over', await live() === 0); ok('not proof of fault is visible', await page.getByText('Not proof of fault').isVisible())
    const said = await page.locator('#ui h1').innerText(); await click('#why'); ok('Why? opens', await page.locator('.why').isVisible()); await screen('verdict, why'); await click('#view button'); ok('a replay keeps Why? open', await page.locator('.why').isVisible())
    await click('#other'); await see('.stamp'); await click('#other'); ok('same verdict after checking the other driver', await page.locator('#ui h1').innerText() === said)
    await click('#again'); await see('#on'); await click('#on'); await see('.stamp'); ok('Carry on returns to the verdict', await page.locator('#ui h1').innerText() === said)
    await click('#edit'); await see('#undo'); ok('Edit dents keeps the dents', await page.locator('#deep').count() === 1)
    await page.goBack(); await see('#on'); ok('browser Back goes home and keeps the crash', true); await click('#new'); ok('New crash is empty', await page.locator('#undo').count() === 0)
    // The example: no search, until the evidence is changed.
    await click('#home'); await click('#ex'); await see('.who'); ok('example hides the network read', !(await page.locator('.brain').count())); await click('.who button'); await see('.stamp'); ok('example needs no search', await live() === 0)
    await click('#fix'); await click('.go'); await see('.who'); ok('Move the cars after the example searches for real', await live() > 0, await live())
    await click('#home'); await click('#new'); await click('#home'); await click('#ex'); await click('.who button'); await see('.stamp'); await click('#edit'); await click('.go'); await click('.go'); await see('#lie'); await click('.go'); await page.waitForTimeout(100); ok('Edit dents after the example searches for real', await live() > 0, await live())
    // A worker that dies.
    await page.evaluate(() => { window.breakWorkers = true }); await click('#dots li:nth-child(2) button'); await click('.go'); await click('.who button'); await page.getByText('Try again').waitFor(); ok('dead worker gives a message', true, await h1()); await page.evaluate(() => { window.breakWorkers = false }); await click('.go'); await see('.who'); ok('Try again searches again', await live() > 0)
    ok('no console errors', !bad.length, bad.join(' | ')); bad.length = 0
    await page.route('**/vehicles.glb', r => r.abort()); await page.goto(home); await see('#load .go'); ok('missing car file gives a message', true, (await page.locator('#load p').innerText())); await page.unroute('**/vehicles.glb')
    await page.click('#load .go'); await see('#new'); ok('and Try again recovers', true)
  } catch (e) { ok('stopped early at "' + await h1().catch(() => '?') + '"', false, e.message.split('\n')[0]) } finally { page.off('pageerror', onError); page.off('console', onConsole) }
  return out.join('\n')
}
