// Smoke test in a headless browser: the game loads, doesn't crash and a few turns can be played.
// Saves a screenshot to artifacts/screenshot.png (for visual checks).
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { startServer } from '../tools/serve.mjs';

const candidates = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean);
const executablePath = candidates.find((p) => existsSync(p));
if (!executablePath) {
  console.error('Chrome/Chromium not found. Set CHROME_PATH.');
  process.exit(2);
}

const server = await startServer(0);
const url = `http://127.0.0.1:${server.address().port}/index.html`;
const browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] });
const errors = [];
let failed = false;
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  await page.goto(url);
  await page.waitForFunction(() => window.__game);
  // first visit: the new game dialog acts as the main menu
  await page.waitForSelector('#new-game-dialog[open]', { timeout: 2000 });
  await page.screenshot({ path: 'artifacts/screenshot-menu.png' });
  await page.click('#new-game-dialog button[value="cancel"]');
  await page.evaluate(() => window.__game.newGame(54321));
  await page.evaluate(() => window.__game.setAnimSpeed(0.25));
  const shownVersion = await page.textContent('#version');
  const expected = await page.evaluate(() => window.__game.version);
  if (shownVersion !== `v${expected}`) throw new Error(`header version mismatch: ${shownVersion}`);

  // click the player's unit and a tile it can move to
  const box = await page.locator('#board').boundingBox();
  if (!box) throw new Error('canvas is not visible');

  for (let i = 0; i < 5; i++) {
    await page.evaluate(() => window.__game.endTurn());
    await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 5000 });
  }
  const turn = await page.evaluate(() => window.__game.getState().turn);
  if (turn < 6 && (await page.evaluate(() => window.__game.getState().winner)) === null) {
    throw new Error(`turns are not advancing (turn=${turn})`);
  }
  // the chronicle must not reveal AI actions in the fog of war: no line may be an entry the player didn't see
  const leak = await page.evaluate(() => {
    const st = window.__game.getState();
    if (st.winner !== null) return null;
    const line = (e) => `${e.turn}. ${e.msg}`;
    const pub = new Set(st.log.filter((e) => !e.seen || e.seen.includes(0)).map(line));
    const secret = new Set(st.log.filter((e) => e.seen && !e.seen.includes(0)).map(line).filter((l) => !pub.has(l)));
    return [...document.querySelectorAll('#log li')].map((li) => li.textContent).find((t) => secret.has(t)) || null;
  });
  if (leak) throw new Error(`chronicle reveals an action in fog: ${leak}`);
  await page.click('#board', { position: { x: box.width / 2, y: box.height / 2 } });

  // Tab selects a unit with moves left and hovering a distant tile shows the path
  if ((await page.evaluate(() => window.__game.getState().winner)) === null) {
    await page.keyboard.press('Tab');
    const picked = await page.evaluate(() => window.__game.selectedId());
    if (picked === null) throw new Error('Tab selected no unit');
    const far = await page.evaluate(async () => {
      const g = await import('./src/game.js');
      const rnd = await import('./src/render.js');
      const st = window.__game.getState();
      const u = g.getUnit(st, window.__game.selectedId());
      let bestK = null;
      for (const [k] of g.reachable(st, u)) {
        const [q, r] = k.split(',').map(Number);
        const len = g.pathTo(st, u, q, r).length;
        if (!bestK || len > bestK.len) bestK = { q, r, len };
      }
      if (!bestK) return null;
      // convert the tile center to page coordinates
      const c = rnd.tileCenter(bestK.q, bestK.r);
      const { w } = rnd.canvasSize(st);
      const rect = document.getElementById('board').getBoundingClientRect();
      const k = rect.width / w;
      return { x: rect.left + c.x * k, y: rect.top + c.y * k };
    });
    if (far) await page.mouse.move(far.x, far.y);
  }
  await mkdir('artifacts', { recursive: true });
  await page.screenshot({ path: 'artifacts/screenshot.png', fullPage: true });

  // wide screen: the board fills the column as far as the window height allows, stays sharp and stays in view
  // while the side panel scrolls (a separate page, so the game above is untouched)
  {
    const wide = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
    wide.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    await wide.goto(url);
    await wide.waitForFunction(() => window.__game);
    await wide.evaluate(() => { document.getElementById('new-game-dialog').close(); window.__game.newGame(54321); });
    for (const size of ['small', 'large']) {
      await wide.evaluate((sz) => window.__game.newGame(54321, { size: sz }), size);
      await wide.waitForTimeout(150); // the resize observer sharpens the backing store
      const m = await wide.evaluate(async () => {
        const rnd = await import('./src/render.js');
        const b = document.getElementById('board');
        const { w, h } = rnd.canvasSize(window.__game.getState());
        const r = b.getBoundingClientRect();
        return { w, h, cw: r.width, ch: r.height, bw: b.width, col: b.parentElement.clientWidth, vh: window.innerHeight,
          scale: rnd.boardScale(r.width, w) };
      });
      if (m.ch > m.vh - 20) throw new Error(`${size} map taller than the window: ${m.ch}px of ${m.vh}px`);
      if (m.cw < Math.min(m.col, (m.vh - 24) * (m.w / m.h)) - 2) throw new Error(`${size} map doesn't fill the room it has: ${m.cw}px`);
      if (m.cw <= m.w) throw new Error(`${size} map not shown larger on a wide screen: ${m.cw}px for ${m.w}px`);
      if (m.bw !== Math.round(m.w * m.scale)) throw new Error(`${size} map backing store not sharpened: ${m.bw} for ${m.w} × ${m.scale}`);
    }
    // a click on the enlarged board still lands on the right tile (the unit panel then makes the page long)
    const hit = await wide.evaluate(async () => {
      const rnd = await import('./src/render.js');
      const st = window.__game.getState();
      const u = st.units.find((x) => x.owner === 0);
      const c = rnd.tileCenter(u.q, u.r);
      const r = document.getElementById('board').getBoundingClientRect();
      const k = r.width / rnd.canvasSize(st).w;
      return { x: r.left + c.x * k, y: r.top + c.y * k, id: u.id };
    });
    await wide.mouse.click(hit.x, hit.y);
    if ((await wide.evaluate(() => window.__game.selectedId())) !== hit.id) throw new Error('click on the enlarged board missed the unit');
    // scrolled to the bottom of the side panel, the whole board is still on screen
    await wide.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await wide.waitForTimeout(100);
    const stuck = await wide.evaluate(() => {
      const r = document.getElementById('board').getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, vh: window.innerHeight, scrolled: window.scrollY };
    });
    if (stuck.scrolled < 200) throw new Error('the page is too short to test the sticky board');
    if (stuck.top < 0 || stuck.bottom > stuck.vh) throw new Error(`board scrolled away: ${JSON.stringify(stuck)}`);
    await wide.screenshot({ path: 'artifacts/screenshot-wide.png' });
    // keyboard cursor: the arrows start on the selected unit and step, Space moves the unit to the cursor tile
    const kb = await wide.evaluate(async () => {
      const inp = await import('./src/input.js');
      const g = await import('./src/game.js');
      const st = window.__game.getState();
      const u = g.getUnit(st, window.__game.selectedId());
      const reach = g.reachable(st, u);
      const keys = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' };
      const dir = Object.keys(keys).find((d) => {
        const t = inp.cursorStep(st, u, d);
        return reach.has(`${t.q},${t.r}`) && !g.unitAt(st, t.q, t.r) && !g.cityAt(st, t.q, t.r);
      });
      return { key: keys[dir], to: dir && inp.cursorStep(st, u, dir), id: u.id, from: { q: u.q, r: u.r } };
    });
    if (!kb.key) throw new Error('no free tile next to the unit for the keyboard cursor test');
    await wide.keyboard.press(kb.key);
    const first = await wide.evaluate(() => window.__game.cursor());
    if (!first || first.q !== kb.from.q || first.r !== kb.from.r) throw new Error(`cursor didn't start on the selected unit: ${JSON.stringify(first)}`);
    await wide.keyboard.press(kb.key);
    const second = await wide.evaluate(() => window.__game.cursor());
    if (!second || second.q !== kb.to.q || second.r !== kb.to.r) throw new Error(`cursor didn't step: ${JSON.stringify(second)}`);
    if (await wide.evaluate(() => document.getElementById('tooltip').hidden)) throw new Error('no tooltip at the keyboard cursor');
    await wide.screenshot({ path: 'artifacts/screenshot-cursor.png' });
    await wide.keyboard.press(' ');
    await wide.waitForFunction(([id, q, r]) => {
      const u = window.__game.getState().units.find((x) => x.id === id);
      return u && u.q === q && u.r === r;
    }, [kb.id, kb.to.q, kb.to.r], { timeout: 5000 }).catch(() => {});
    await wide.waitForTimeout(600); // the walk animation ends
    const moved = await wide.evaluate((id) => window.__game.getState().units.find((x) => x.id === id), kb.id);
    if (!moved || moved.q !== kb.to.q || moved.r !== kb.to.r) throw new Error(`Space didn't move the unit to the cursor: ${JSON.stringify(moved && { q: moved.q, r: moved.r })}`);
    const kept = await wide.evaluate(() => window.__game.cursor());
    if (!kept || kept.q !== kb.to.q) throw new Error('the cursor left its tile after Space');
    // Tab brings the cursor along to the next unit
    await wide.keyboard.press('Tab');
    const tabbed = await wide.evaluate(() => {
      const st = window.__game.getState();
      const u = st.units.find((x) => x.id === window.__game.selectedId());
      return { u: u && { q: u.q, r: u.r }, c: window.__game.cursor() };
    });
    if (tabbed.u && (!tabbed.c || tabbed.c.q !== tabbed.u.q || tabbed.c.r !== tabbed.u.r)) throw new Error(`Tab left the cursor behind: ${JSON.stringify(tabbed)}`);
    // Shift + arrow jumps the cursor several tiles at once (stopping at the map edge)
    let jumpFrom = await wide.evaluate(() => window.__game.cursor());
    if (!jumpFrom) { await wide.keyboard.press('ArrowLeft'); jumpFrom = await wide.evaluate(() => window.__game.cursor()); }
    await wide.keyboard.press('Shift+ArrowRight');
    const jump = await wide.evaluate(async ({ from }) => {
      const inp = await import('./src/input.js');
      return { want: inp.cursorStep(window.__game.getState(), from, 'right', inp.CURSOR_JUMP), got: window.__game.cursor() };
    }, { from: jumpFrom });
    if (!jump.got || jump.got.q !== jump.want.q || jump.got.r !== jump.want.r) throw new Error(`Shift + arrow didn't jump the cursor: ${JSON.stringify(jump)}`);
    // Home brings the cursor back to the selected unit, a second Home to the own capital
    await wide.keyboard.press('Home');
    const homed = await wide.evaluate(() => {
      const st = window.__game.getState();
      const u = st.units.find((x) => x.id === window.__game.selectedId());
      const cap = st.cities.find((c) => c.owner === 0 && c.capital);
      return { u: u && { q: u.q, r: u.r }, cap: { q: cap.q, r: cap.r }, c: window.__game.cursor() };
    });
    const want1 = homed.u || homed.cap;
    if (!homed.c || homed.c.q !== want1.q || homed.c.r !== want1.r) throw new Error(`Home didn't bring the cursor to the selection: ${JSON.stringify(homed)}`);
    await wide.keyboard.press('Home');
    const homed2 = await wide.evaluate(() => window.__game.cursor());
    if (!homed2 || homed2.q !== homed.cap.q || homed2.r !== homed.cap.r) throw new Error(`a second Home didn't go to the capital: ${JSON.stringify(homed2)}`);
    await wide.keyboard.press('Escape');
    if (await wide.evaluate(() => window.__game.cursor())) throw new Error('Esc did not hide the keyboard cursor');
    // ] / [ step through own cities (capital first); a shown cursor follows
    const towns = await wide.evaluate(() => {
      const st = window.__game.getState();
      const extra = st.cities.find((c) => c.owner === null);
      extra.owner = 0;
      window.__game.refresh();
      return { cap: st.cities.find((c) => c.owner === 0 && c.capital).id, extra: { id: extra.id, q: extra.q, r: extra.r } };
    });
    await wide.keyboard.press(']');
    let pickedCity = await wide.evaluate(() => ({ c: window.__game.selectedCityId(), u: window.__game.selectedId() }));
    if (pickedCity.c !== towns.cap || pickedCity.u !== null) throw new Error(`] didn't select the capital alone: ${JSON.stringify(pickedCity)}`);
    const capName = await wide.evaluate((id) => window.__game.getState().cities.find((c) => c.id === id).name, towns.cap);
    if (!(await wide.evaluate(() => document.getElementById('info').textContent)).includes(capName)) throw new Error('the info panel doesn\'t show the city after ]');
    await wide.keyboard.press(']');
    if (await wide.evaluate(() => window.__game.selectedCityId()) !== towns.extra.id) throw new Error('the second ] didn\'t select the next city');
    await wide.keyboard.press('[');
    if (await wide.evaluate(() => window.__game.selectedCityId()) !== towns.cap) throw new Error('[ didn\'t go back to the capital');
    await wide.keyboard.press('ArrowLeft'); // shows the cursor on the selected city
    await wide.keyboard.press('[');
    const curCity = await wide.evaluate(() => window.__game.cursor());
    if (!curCity || curCity.q !== towns.extra.q || curCity.r !== towns.extra.r) throw new Error(`the cursor didn't follow [: ${JSON.stringify(curCity)}`);
    await wide.screenshot({ path: 'artifacts/screenshot-citykeys.png' });
    // } / { step through own cities that can still recruit (free tile, gold); with none a short note says so
    let ready = await wide.evaluate(() => {
      const st = window.__game.getState();
      const gold = st.gold[0];
      st.gold[0] = 300;
      window.__game.refresh();
      return { gold, ids: st.cities.filter((c) => c.owner === 0 && !c.order && !st.units.some((u) => u.q === c.q && u.r === c.r)).map((c) => c.id) };
    });
    const goldBefore = ready.gold;
    ready = ready.ids;
    if (!ready.length) throw new Error('smoke setup: no own city can recruit');
    await wide.keyboard.press('}');
    const firstReady = await wide.evaluate(() => window.__game.selectedCityId());
    if (!ready.includes(firstReady)) throw new Error(`} selected a city that can't recruit: ${firstReady} not in ${JSON.stringify(ready)}`);
    const curReady = await wide.evaluate(() => window.__game.cursor());
    const readyTile = await wide.evaluate((id) => { const c = window.__game.getState().cities.find((k) => k.id === id); return { q: c.q, r: c.r }; }, firstReady);
    if (!curReady || curReady.q !== readyTile.q || curReady.r !== readyTile.r) throw new Error('the cursor didn\'t follow }');
    if (ready.length > 1) {
      await wide.keyboard.press('}');
      const second = await wide.evaluate(() => window.__game.selectedCityId());
      if (!ready.includes(second) || second === firstReady) throw new Error('the second } didn\'t move to another recruit-ready city');
      await wide.keyboard.press('{');
      if (await wide.evaluate(() => window.__game.selectedCityId()) !== firstReady) throw new Error('{ didn\'t step back');
    }
    // = buys the ★ suggested unit in the selected recruit-ready city and moves on to the next one
    await wide.keyboard.press('}');
    const eqCity = await wide.evaluate(() => window.__game.selectedCityId());
    const eqBefore = await wide.evaluate(() => window.__game.getState().units.length);
    await wide.keyboard.press('=');
    const eq = await wide.evaluate((id) => {
      const st = window.__game.getState();
      const c = st.cities.find((k) => k.id === id);
      return { units: st.units.length, there: st.units.some((u) => u.owner === 0 && u.q === c.q && u.r === c.r), sel: window.__game.selectedCityId() };
    }, eqCity);
    if (eq.units !== eqBefore + 1 || !eq.there) throw new Error('= didn\'t recruit in the selected city');
    if (ready.length > 1 && (eq.sel === eqCity || !ready.includes(eq.sel))) throw new Error('= didn\'t move on to the next recruit-ready city');
    // * builds the ★ suggested building in the selected city (the panel names it first); undone afterwards so later
    // checks see the city as before
    const bSel = await wide.evaluate(() => window.__game.selectedCityId());
    const bHint = await wide.evaluate(() => { const el = document.querySelector('.build-suggest'); return el ? el.textContent : ''; });
    if (!bHint.includes('★ Suggested:')) throw new Error(`the city panel shows no suggested building: "${bHint}"`);
    const bStar = await wide.evaluate(() => { const el = document.querySelector('button[data-build].suggested'); return el ? el.dataset.build : null; });
    const bBefore = await wide.evaluate((id) => { const st = window.__game.getState(); return { b: [...(st.cities.find((k) => k.id === id).buildings || [])], gold: st.gold[0] }; }, bSel);
    await wide.keyboard.press('*');
    const bAfter = await wide.evaluate((id) => { const st = window.__game.getState(); return { b: [...(st.cities.find((k) => k.id === id).buildings || [])], gold: st.gold[0], sel: window.__game.selectedCityId() }; }, bSel);
    if (bAfter.b.length !== bBefore.b.length + 1 || bAfter.gold >= bBefore.gold || bAfter.sel !== bSel) throw new Error(`* didn't build in the selected city: ${JSON.stringify({ bBefore, bAfter })}`);
    if (bAfter.b[bAfter.b.length - 1] !== bStar) throw new Error(`* built ${bAfter.b[bAfter.b.length - 1]}, the panel suggested ${bStar}`);
    await wide.evaluate(({ id, b }) => { const st = window.__game.getState(); st.cities.find((k) => k.id === id).buildings = b; window.__game.refresh(); }, { id: bSel, b: bBefore.b });
    await wide.evaluate(() => { window.__game.getState().gold[0] = 0; window.__game.refresh(); });
    await wide.keyboard.press('*');
    const bNote = await wide.evaluate(() => { const el = document.getElementById('key-note'); return el.hidden ? '' : el.textContent; });
    if (!bNote.includes('Nothing to build')) throw new Error(`* without gold showed no note: "${bNote}"`);
    // without gold the Build buttons turn into 🏗 save-up buttons: one saves the city up for the building, the
    // cancel button calls it off
    const saveBtn = await wide.evaluate(() => { const el = document.querySelector('button[data-build-order]'); return el ? el.dataset.buildOrder : null; });
    if (!saveBtn) throw new Error('no 🏗 save-up button without gold');
    await wide.click(`button[data-build-order="${saveBtn}"]`);
    const saving = await wide.evaluate((id) => ({
      order: window.__game.getState().cities.find((k) => k.id === id).buildOrder,
      line: (document.querySelector('.build-order') || {}).textContent || '',
      pressed: document.querySelector('button[data-build-order].ordered') ? true : false,
    }), bSel);
    if (saving.order !== saveBtn || !saving.line.includes('Saving up for') || !saving.pressed) throw new Error(`save-up didn't take: ${JSON.stringify(saving)}`);
    await wide.screenshot({ path: 'artifacts/screenshot-build-order.png' });
    await wide.click('button[data-build-order-cancel]');
    const unsaved = await wide.evaluate((id) => window.__game.getState().cities.find((k) => k.id === id).buildOrder, bSel);
    if (unsaved !== undefined) throw new Error('✖ Stop saving up left the build order');
    await wide.evaluate(() => { window.__game.getState().gold[0] = 0; window.__game.refresh(); });
    await wide.keyboard.press('}');
    const note = await wide.evaluate(() => { const el = document.getElementById('key-note'); return el.hidden ? '' : el.textContent; });
    if (!note.includes('No city of yours can recruit')) throw new Error(`} without gold showed no note: "${note}"`);
    await wide.evaluate((g) => { window.__game.getState().gold[0] = g; window.__game.refresh(); }, goldBefore);
    // / selects the nearest visible enemy unit (the cursor follows), \ steps back
    const foe = await wide.evaluate(() => {
      const st = window.__game.getState();
      const mine = st.units.find((u) => u.owner === 0);
      const e = st.units.find((u) => u.owner === 1);
      const busy = (q, r) => st.units.some((u) => u.q === q && u.r === r) || st.cities.some((c) => c.q === q && c.r === r);
      const dirs = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
      const spot = dirs.map(([dq, dr]) => ({ q: mine.q + dq, r: mine.r + dr }))
        .find((t) => st.tiles[`${t.q},${t.r}`] && !['water', 'mountains'].includes(st.tiles[`${t.q},${t.r}`].terrain) && !busy(t.q, t.r));
      Object.assign(e, spot);
      window.__game.refresh();
      return { id: e.id, q: e.q, r: e.r };
    });
    await wide.keyboard.press('/');
    const foeSel = await wide.evaluate(() => ({ u: window.__game.selectedId(), c: window.__game.cursor() }));
    if (foeSel.u !== foe.id) throw new Error(`/ didn't select the nearest enemy: ${JSON.stringify({ foe, foeSel })}`);
    if (!foeSel.c || foeSel.c.q !== foe.q || foeSel.c.r !== foe.r) throw new Error(`the cursor didn't follow /: ${JSON.stringify(foeSel)}`);
    await wide.screenshot({ path: 'artifacts/screenshot-enemykeys.png' });
    await wide.keyboard.press('Escape');
    // Shift + Tab goes back to the unit Tab came from
    await wide.keyboard.press('Tab');
    const tabA = await wide.evaluate(() => window.__game.selectedId());
    await wide.keyboard.press('Tab');
    await wide.keyboard.press('Shift+Tab');
    const tabBack = await wide.evaluate(() => window.__game.selectedId());
    if (tabA === null || tabBack !== tabA) throw new Error(`Shift + Tab didn't go back to the previous unit: ${JSON.stringify({ tabA, tabBack })}`);
    await wide.keyboard.press('Escape');
    // Backspace skips the selected unit for the turn: Tab moves on and passes it by
    await wide.keyboard.press('Tab');
    const skipA = await wide.evaluate(() => window.__game.selectedId());
    if (!(await wide.$('button[data-skip]'))) throw new Error('the unit panel has no Skip button');
    await wide.keyboard.press('Backspace');
    const skipped = await wide.evaluate((id) => {
      const st = window.__game.getState();
      return { skip: !!st.units.find((u) => u.id === id)?.skip, sel: window.__game.selectedId(), ready: st.units.filter((u) => u.owner === 0 && !u.skip).length };
    }, skipA);
    if (!skipped.skip || (skipped.ready > 0 && skipped.sel === skipA)) throw new Error(`Backspace didn't skip the unit: ${JSON.stringify({ skipA, skipped })}`);
    await wide.evaluate((id) => { delete window.__game.getState().units.find((u) => u.id === id).skip; window.__game.refresh(); }, skipA);
    await wide.keyboard.press('Escape');
    await wide.close();
  }

  // hovering a city shows a tooltip with its income
  const cityPt = await page.evaluate(async () => {
    const rnd = await import('./src/render.js');
    const st = window.__game.getState();
    const c = st.cities.find((x) => x.owner === 0) || st.cities[0];
    const p = rnd.tileCenter(c.q, c.r);
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    return { x: rect.left + p.x * k, y: rect.top + p.y * k };
  });
  await page.keyboard.press('Escape');
  await page.mouse.move(cityPt.x, cityPt.y);
  const tipText = await page.evaluate(() => !document.getElementById('tooltip').hidden && document.getElementById('tooltip').textContent);
  if (!tipText || !tipText.includes('gold/turn')) throw new Error(`city tooltip missing: ${tipText}`);
  if (!/Size [1-3]\/3/.test(tipText)) throw new Error(`city tooltip has no size: ${tipText}`);
  // hovering a unit shows its stats
  const unitPt = await page.evaluate(async () => {
    const rnd = await import('./src/render.js');
    const st = window.__game.getState();
    const u = st.units.find((x) => x.owner === 0);
    if (!u) return null;
    const p = rnd.tileCenter(u.q, u.r);
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    return { x: rect.left + p.x * k, y: rect.top + p.y * k };
  });
  if (unitPt) {
    await page.mouse.move(unitPt.x + 1, unitPt.y + 1);
    const ut = await page.evaluate(() => !document.getElementById('tooltip').hidden && document.getElementById('tooltip').textContent);
    if (!ut || !/HP \d+\/\d+/.test(ut) || !ut.includes('Defense')) throw new Error(`unit tooltip missing: ${ut}`);
    await page.screenshot({ path: 'artifacts/screenshot-unit-tip.png' });
  }
  await page.screenshot({ path: 'artifacts/screenshot-city.png' });

  // AI turn at full speed: capture a frame mid-animation
  await page.evaluate(() => window.__game.setAnimSpeed(1));
  const unitsBefore = await page.evaluate(() => window.__game.getState().units.length);
  await page.evaluate(() => window.__game.endTurn());
  await page.waitForFunction(() => window.__game.isBusy(), null, { timeout: 2000 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'artifacts/screenshot-anim.png' });
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 15000 });
  if (unitsBefore === 0) throw new Error('no units');

  // player move: after the animation the unit stands on the target
  const moved = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const rnd = await import('./src/render.js');
    const st = window.__game.getState();
    if (st.winner !== null) return { skip: true };
    window.__game.nextUnit();
    const u = g.getUnit(st, window.__game.selectedId());
    if (!u) return { skip: true };
    const [k] = g.reachable(st, u).keys();
    if (!k) return { skip: true };
    const [q, r] = k.split(',').map(Number);
    const c = rnd.tileCenter(q, r);
    const rect = document.getElementById('board').getBoundingClientRect();
    const s = rect.width / rnd.canvasSize(st).w;
    return { id: u.id, q, r, x: rect.left + c.x * s, y: rect.top + c.y * s };
  });
  if (!moved.skip) {
    await page.mouse.click(moved.x, moved.y);
    await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 5000 });
    const at = await page.evaluate((id) => window.__game.getState().units.find((u) => u.id === id), moved.id);
    if (!at || at.q !== moved.q || at.r !== moved.r) throw new Error('unit did not move on click');
  }

  // undo move: without fog every ordinary move can be undone – via the panel button and the Z key
  await page.evaluate(() => window.__game.newGame(777, { fog: false }));
  const undoMove = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const rnd = await import('./src/render.js');
    const st = window.__game.getState();
    window.__game.nextUnit();
    const u = g.getUnit(st, window.__game.selectedId());
    const k = [...g.reachable(st, u).keys()].find((key) => {
      const [q, r] = key.split(',').map(Number);
      return !g.cityAt(st, q, r);
    });
    const [q, r] = k.split(',').map(Number);
    const c = rnd.tileCenter(q, r);
    const rect = document.getElementById('board').getBoundingClientRect();
    const s = rect.width / rnd.canvasSize(st).w;
    return { id: u.id, from: { q: u.q, r: u.r }, x: rect.left + c.x * s, y: rect.top + c.y * s };
  });
  const posOf = (id) => page.evaluate((i) => { const u = window.__game.getState().units.find((x) => x.id === i); return u && { q: u.q, r: u.r }; }, id);
  for (const how of ['button', 'key']) {
    await page.mouse.click(undoMove.x, undoMove.y);
    await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 5000 });
    if (!(await page.evaluate(() => window.__game.canUndo()))) throw new Error('move without fog cannot be undone');
    if (how === 'button') await page.locator('#info').screenshot({ path: 'artifacts/screenshot-undo.png' });
    if (how === 'button') await page.click('#info button[data-undo]');
    else await page.keyboard.press('z');
    const pos = await posOf(undoMove.id);
    if (!pos || pos.q !== undoMove.from.q || pos.r !== undoMove.from.r) throw new Error(`undo move (${how}) did not return the unit`);
    if (await page.evaluate(() => window.__game.canUndo())) throw new Error('an entry remained on the stack after undo');
  }

  // fortify: the undone unit hasn't acted, so it can dig in via the panel button; F fortifies the next one
  await page.click('#info button[data-fortify]');
  const fort = await page.evaluate((id) => {
    const st = window.__game.getState();
    return { first: !!st.units.find((u) => u.id === id).fortified, next: window.__game.selectedId() };
  }, undoMove.id);
  if (!fort.first) throw new Error('the fortify button did not fortify the unit');
  if (fort.next !== null) {
    await page.keyboard.press('f');
    const ok = await page.evaluate((id) => !!window.__game.getState().units.find((u) => u.id === id).fortified, fort.next);
    if (!ok) throw new Error('the F key did not fortify the next unit');
  }
  await page.screenshot({ path: 'artifacts/screenshot-fortify.png' });

  // move order: hovering a far known tile shows a dashed route, a click sends the unit, it walks on next turn
  await page.evaluate(() => window.__game.newGame(31, { fog: false }));
  // the clicks above may have scrolled the page (how far depends on how long the side panel is)
  await page.evaluate(() => window.scrollTo(0, 0));
  const order = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const rnd = await import('./src/render.js');
    const st = window.__game.getState();
    window.__game.nextUnit();
    const u = g.getUnit(st, window.__game.selectedId());
    const reach = g.reachable(st, u);
    let best = null;
    for (const t of Object.values(st.tiles)) {
      if (reach.has(`${t.q},${t.r}`) || g.unitAt(st, t.q, t.r) || g.cityAt(st, t.q, t.r)) continue;
      const r = g.planRoute(st, u, t.q, t.r);
      if (r && r.turns === 3 && (!best || r.path.length > best.len)) best = { q: t.q, r: t.r, len: r.path.length };
    }
    const c = rnd.tileCenter(best.q, best.r);
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    return { id: u.id, q: best.q, r: best.r, x: rect.left + c.x * k, y: rect.top + c.y * k };
  });
  await page.mouse.move(order.x, order.y);
  await page.screenshot({ path: 'artifacts/screenshot-order.png' });
  await page.mouse.click(order.x, order.y);
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 5000 });
  const afterOrder = await page.evaluate((id) => { const u = window.__game.getState().units.find((x) => x.id === id); return { goto: u.goto, q: u.q, r: u.r }; }, order.id);
  if (!afterOrder.goto || afterOrder.goto.q !== order.q) throw new Error(`move order not set: ${JSON.stringify(afterOrder)}`);
  await page.evaluate(() => window.__game.endTurn());
  await page.waitForFunction(() => !window.__game.isBusy() && window.__game.getState().current === 0, null, { timeout: 15000 });
  const walked = await page.evaluate((id) => { const u = window.__game.getState().units.find((x) => x.id === id); return u && { q: u.q, r: u.r, goto: u.goto }; }, order.id);
  if (walked && walked.q === afterOrder.q && walked.r === afterOrder.r && walked.goto) throw new Error('the unit did not walk on at the start of the turn');

  // auto-explore: the panel button (with fog) sends the selected unit into the fog, X sends the next one
  await page.evaluate(() => window.__game.newGame(31, { happenings: false }));
  await page.evaluate(() => window.__game.nextUnit());
  const exp0 = await page.evaluate(() => {
    const st = window.__game.getState();
    const u = st.units.find((x) => x.id === window.__game.selectedId());
    return { id: u.id, q: u.q, r: u.r, known: st.explored[0].length };
  });
  await page.click('#info button[data-explore]');
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 5000 });
  const exp1 = await page.evaluate((id) => {
    const st = window.__game.getState();
    const u = st.units.find((x) => x.id === id);
    return { explore: !!u.explore, q: u.q, r: u.r, known: st.explored[0].length, panel: document.getElementById('info').textContent };
  }, exp0.id);
  if (!exp1.explore || (exp1.q === exp0.q && exp1.r === exp0.r) || exp1.known <= exp0.known) throw new Error(`explore did not send the unit: ${JSON.stringify(exp1)}`);
  if (!exp1.panel.includes('Exploring the fog') || !exp1.panel.includes('Stop exploring')) throw new Error('the panel does not show the explore order');
  await page.screenshot({ path: 'artifacts/screenshot-explore.png' });
  await page.evaluate(() => window.__game.nextUnit());
  const exp2id = await page.evaluate(() => window.__game.selectedId());
  if (exp2id !== null && exp2id !== exp0.id) {
    await page.keyboard.press('x');
    await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 5000 });
    const ok = await page.evaluate((id) => !!window.__game.getState().units.find((u) => u.id === id).explore, exp2id);
    if (!ok) throw new Error('the X key did not send the unit exploring');
  }

  // sentry: the panel button puts a wounded unit to rest (eye badge, Tab moves on, end-turn count drops),
  // W puts the next one on watch; at the start of the next turn the healed one wakes with a banner line
  await page.evaluate(() => window.__game.newGame(31, { happenings: false }));
  await page.evaluate(() => window.__game.nextUnit());
  const sen0 = await page.evaluate(() => {
    const g = window.__game;
    const u = g.getState().units.find((x) => x.id === g.selectedId());
    u.hp -= 1; // wounded: the button offers rest until healed
    g.refresh();
    return { id: u.id, label: document.getElementById('end-turn').textContent };
  });
  const senBtn = await page.textContent('#info button[data-sentry]');
  if (!senBtn.includes('Rest until healed')) throw new Error(`sentry button text: ${senBtn}`);
  await page.click('#info button[data-sentry]');
  const sen1 = await page.evaluate((id) => {
    const g = window.__game;
    return { sentry: g.getState().units.find((u) => u.id === id).sentry, sel: g.selectedId(), label: document.getElementById('end-turn').textContent };
  }, sen0.id);
  const idle = (t) => Number((t.match(/· (\d+)/) || [0, 0])[1]);
  if (sen1.sentry !== 'heal' || sen1.sel === sen0.id || idle(sen1.label) !== idle(sen0.label) - 1) {
    throw new Error(`sentry did not rest the unit: ${JSON.stringify({ sen0, sen1 })}`);
  }
  if (sen1.sel !== null) {
    await page.keyboard.press('w');
    const watch = await page.evaluate((id) => window.__game.getState().units.find((u) => u.id === id).sentry, sen1.sel);
    if (watch !== 'watch') throw new Error(`the W key did not put the unit on watch: ${watch}`);
  }
  await page.screenshot({ path: 'artifacts/screenshot-sentry.png' });
  await page.evaluate(() => window.__game.endTurn());
  await page.waitForFunction(() => !window.__game.isBusy() && window.__game.getState().current === 0, null, { timeout: 15000 });
  const sen2 = await page.evaluate((id) => ({
    sentry: window.__game.getState().units.find((u) => u.id === id).sentry, notice: document.getElementById('notice').textContent,
  }), sen0.id);
  if (sen2.sentry || !sen2.notice.includes('is fully healed and ready')) throw new Error(`the rested unit did not wake: ${JSON.stringify(sen2)}`);

  // wall volley: the capital gets walls and an AI warrior next to it; ending the turn the walls shoot it
  // (a stone flies, slowed down for the screenshot), the chronicle says so and the threat overlay marks the AI's walls
  await page.evaluate(() => window.__game.newGame(31, { happenings: false, fog: false }));
  const vol = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const { neighbors } = await import('./src/hex.js');
    const st = window.__game.getState();
    const cap = st.cities.find((c) => c.owner === 0 && c.capital);
    cap.buildings = ['walls'];
    const n = neighbors(cap.q, cap.r).find((p) => g.isPassable(st, p.q, p.r) && !g.unitAt(st, p.q, p.r) && !g.cityAt(st, p.q, p.r));
    const foe = g.spawnUnit(st, 'warrior', 1, n.q, n.r);
    g.drainEvents(st);
    window.__game.refresh();
    return { id: foe.id, city: cap.name };
  });
  await page.evaluate(() => window.__game.setAnimSpeed(3));
  await page.evaluate(() => window.__game.endTurn());
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'artifacts/screenshot-volley.png' });
  await page.evaluate(() => window.__game.setAnimSpeed(1));
  await page.waitForFunction(() => !window.__game.isBusy() && window.__game.getState().current === 0, null, { timeout: 15000 });
  const volLog = await page.textContent('#log');
  if (!volLog.includes(`the walls of ${vol.city} hit Warrior (−2)`)) throw new Error(`wall volley missing in the chronicle: ${volLog.slice(0, 300)}`);
  const volThreat = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const { neighbors } = await import('./src/hex.js');
    const st = window.__game.getState();
    const c = st.cities.find((x) => x.owner === 1);
    c.buildings = ['walls'];
    const t = g.threatTiles(st, 0);
    return neighbors(c.q, c.r).filter((p) => g.isPassable(st, p.q, p.r)).every((p) => t.get(`${p.q},${p.r}`) >= 1);
  });
  if (!volThreat) throw new Error('the threat overlay ignores enemy walls');

  // animation speed: the header button cycles normal → fast → off (remembered), A cycles back to normal
  const sp0 = await page.evaluate(() => window.__game.animSpeed().id);
  await page.click('#anim-speed');
  const sp1 = await page.evaluate(() => ({ ...window.__game.animSpeed(), icon: document.getElementById('anim-speed').textContent,
    pref: JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => localStorage.getItem(k).includes('animSpeed')) || 'x') || '{}').animSpeed }));
  if (sp0 !== 'normal' || sp1.id !== 'fast' || !(sp1.speed > 0 && sp1.speed < 1) || sp1.icon !== '⏩' || sp1.pref !== 'fast') {
    throw new Error(`animation speed button: ${JSON.stringify({ sp0, sp1 })}`);
  }
  await page.keyboard.press('a');
  const sp2 = await page.evaluate(() => window.__game.animSpeed());
  await page.keyboard.press('a');
  const sp3 = await page.evaluate(() => window.__game.animSpeed());
  if (sp2.id !== 'off' || sp2.speed !== 0 || sp3.id !== 'normal' || sp3.speed !== 1) throw new Error(`key A: ${JSON.stringify({ sp2, sp3 })}`);

  // end-turn reminder: with idle units the first press only asks, the second ends the turn
  await page.evaluate(() => window.__game.newGame(4242));
  const label0 = await page.textContent('#end-turn');
  if (!/End turn · \d+/.test(label0)) throw new Error(`end-turn button does not count idle units: ${label0}`);
  await page.click('#end-turn');
  const armed = await page.evaluate(() => ({ turn: window.__game.getState().turn, cur: window.__game.getState().current, text: document.getElementById('end-turn').textContent }));
  if (armed.turn !== 1 || armed.cur !== 0 || armed.text !== 'Really end?') throw new Error(`first press ended the turn: ${JSON.stringify(armed)}`);
  await page.click('#end-turn');
  await page.waitForFunction(() => !window.__game.isBusy() && window.__game.getState().turn === 2, null, { timeout: 15000 });

  // building: in a fresh game select the capital and build a market via the panel button
  await page.evaluate(() => { window.__game.newGame(12345); window.__game.getState().gold[0] = 99; });
  // capPt is measured with the page scrolled to the top; clickTop scrolls back there before clicking it, because
  // the button clicks in between scroll the page (how far depends on how long the side panel is)
  const clickTop = async (pt) => { await page.evaluate(() => window.scrollTo(0, 0)); await page.mouse.click(pt.x, pt.y); };
  await page.evaluate(() => window.scrollTo(0, 0));
  const capPt = await page.evaluate(async () => {
    const rnd = await import('./src/render.js');
    const st = window.__game.getState();
    const c = st.cities.find((x) => x.owner === 0 && x.capital);
    const p = rnd.tileCenter(c.q, c.r);
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    return { x: rect.left + p.x * k, y: rect.top + p.y * k };
  });
  await clickTop(capPt);
  const marketBtn = page.locator('button[data-build="market"]');
  if (!(await marketBtn.count())) throw new Error('city panel is missing the build button');
  await marketBtn.click();
  const hasMarket = await page.evaluate(() => window.__game.getState().cities.find((c) => c.owner === 0 && c.capital).buildings.includes('market'));
  if (!hasMarket) throw new Error('market was not built');
  const growth = await page.locator('.growth').first().textContent();
  if (!/^Size 1\/3 · grows in 5 turns$/.test(growth.trim())) throw new Error(`city panel growth line wrong: ${growth}`);
  const trade = await page.locator('.trade.hub').first().textContent().catch(() => '');
  if (!/Trade hub/.test(trade)) throw new Error(`city panel trade line wrong: ${trade}`);
  await page.screenshot({ path: 'artifacts/screenshot-city-panel.png' });

  // city focus: the panel button sets it, the growth line follows, C cycles on, Balanced resets it
  const focusGold0 = await page.evaluate(() => window.__game.getState().gold[0]);
  await page.locator('button[data-focus="granary"]').click();
  const foc = await page.evaluate(() => ({
    focus: window.__game.getState().cities.find((c) => c.owner === 0 && c.capital).focus,
    pressed: document.querySelector('button[data-focus].on')?.dataset.focus,
    hint: document.querySelector('.hint.focus')?.textContent,
    growth: document.querySelector('.growth')?.textContent,
    gold: window.__game.getState().gold[0],
  }));
  if (foc.focus !== 'granary' || foc.pressed !== 'granary' || !/Granary/.test(foc.hint || '') || !/grows in 3 turns/.test(foc.growth || '') || foc.gold !== focusGold0) {
    throw new Error(`city focus button: ${JSON.stringify(foc)}`);
  }
  await page.screenshot({ path: 'artifacts/screenshot-focus.png' });
  await page.keyboard.press('c');
  const cycled = await page.evaluate(() => window.__game.getState().cities.find((c) => c.owner === 0 && c.capital).focus);
  if (cycled !== 'fortress') throw new Error(`key C did not cycle the focus: ${cycled}`);
  await page.locator('button[data-focus="balanced"]').click();
  const reset = await page.evaluate(() => window.__game.getState().cities.find((c) => c.owner === 0 && c.capital).focus);
  if (reset !== undefined) throw new Error(`balanced focus is stored: ${reset}`);

  // number key recruits in the selected city (the capital must be empty first)
  await page.evaluate(() => {
    const st = window.__game.getState();
    const c = st.cities.find((x) => x.owner === 0 && x.capital);
    st.units = st.units.filter((u) => u.q !== c.q || u.r !== c.r);
    window.__game.refresh();
  });
  await clickTop(capPt);
  await page.keyboard.press('2');
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 5000 });
  const recruited = await page.evaluate(() => {
    const st = window.__game.getState();
    const c = st.cities.find((x) => x.owner === 0 && x.capital);
    const u = st.units.find((x) => x.q === c.q && x.r === c.r);
    return u && u.type;
  });
  if (recruited !== 'archer') throw new Error(`key 2 did not recruit an archer: ${recruited}`);

  // levy: a size-2 capital shows the button; it gives a free warrior and the city drops to size 1
  await page.evaluate(() => {
    const st = window.__game.getState();
    const c = st.cities.find((x) => x.owner === 0 && x.capital);
    st.units = st.units.filter((u) => u.q !== c.q || u.r !== c.r);
    c.size = 2;
    window.__game.refresh();
  });
  await clickTop(capPt);
  const levyBtn = page.locator('button[data-levy]');
  if (!(await levyBtn.count()) || await levyBtn.isDisabled()) throw new Error('levy button missing or disabled in a size-2 city');
  await levyBtn.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'artifacts/screenshot-levy.png' });
  const levyGold = await page.evaluate(() => window.__game.getState().gold[0]);
  await levyBtn.click();
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 5000 });
  const levied = await page.evaluate(() => {
    const st = window.__game.getState();
    const c = st.cities.find((x) => x.owner === 0 && x.capital);
    const u = st.units.find((x) => x.q === c.q && x.r === c.r);
    return { type: u && u.type, size: c.size, gold: st.gold[0], btn: !!document.querySelector('button[data-levy]') };
  });
  if (levied.type !== 'warrior' || levied.size !== 1 || levied.gold !== levyGold || levied.btn) throw new Error(`levy: ${JSON.stringify(levied)}`);

  // recruit order: the occupied capital turns its recruit buttons into ⏳ order buttons; key 1 switches the
  // order, pressing the ordered button cancels it; at the start of the next turn the order is bought
  await page.locator('button[data-order="archer"]').click();
  const ordered = await page.evaluate(() => ({
    order: window.__game.getState().cities.find((c) => c.owner === 0 && c.capital).order,
    line: document.querySelector('.recruit-order')?.textContent || '',
    pressed: document.querySelector('button[data-order="archer"]')?.getAttribute('aria-pressed'),
  }));
  if (ordered.order !== 'archer' || !/Ordered: Archer.*waits until the city tile is free/.test(ordered.line) || ordered.pressed !== 'true') {
    throw new Error(`recruit order button: ${JSON.stringify(ordered)}`);
  }
  await page.locator('.recruit-order').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'artifacts/screenshot-order.png' });
  await page.keyboard.press('1');
  const switched = await page.evaluate(() => window.__game.getState().cities.find((c) => c.owner === 0 && c.capital).order);
  if (switched !== 'warrior') throw new Error(`key 1 did not switch the order: ${switched}`);
  await page.locator('button[data-order="warrior"]').click();
  const cancelled = await page.evaluate(() => window.__game.getState().cities.find((c) => c.owner === 0 && c.capital).order);
  if (cancelled !== undefined) throw new Error(`pressing the ordered button did not cancel it: ${cancelled}`);
  await page.locator('button[data-order="archer"]').click();
  await page.evaluate(() => {
    const st = window.__game.getState();
    const c = st.cities.find((x) => x.owner === 0 && x.capital);
    st.units = st.units.filter((u) => u.q !== c.q || u.r !== c.r); // the levied warrior leaves (test shortcut)
    st.gold[0] = Math.max(st.gold[0], 40);
    window.__game.refresh();
  });
  await page.evaluate(() => window.__game.endTurn());
  await page.waitForFunction(() => window.__game.getState().current === 0 && !window.__game.isBusy(), null, { timeout: 20000 });
  const fulfilled = await page.evaluate(() => {
    const st = window.__game.getState();
    const c = st.cities.find((x) => x.owner === 0 && x.capital);
    const u = st.units.find((x) => x.q === c.q && x.r === c.r);
    return { type: u && u.type, order: c.order, notice: document.getElementById('notice').textContent };
  });
  if (fulfilled.type !== 'archer' || fulfilled.order !== undefined || !/Archer recruited in .* as ordered/.test(fulfilled.notice)) {
    throw new Error(`recruit order not bought at the turn start: ${JSON.stringify(fulfilled)}`);
  }
  await page.evaluate(() => window.__game.showNotice([])); // the banner would shift the map for the clicks below

  // forced march: the archer in the capital (made ready for the test) pushes on for +1 move and 2 HP
  await page.evaluate(() => {
    const st = window.__game.getState();
    const c = st.cities.find((x) => x.owner === 0 && x.capital);
    const u = st.units.find((x) => x.q === c.q && x.r === c.r);
    u.movesLeft = 2; u.hasAttacked = false; u.moved = false; u.hp = 8;
    window.__game.refresh();
  });
  await page.keyboard.press('Escape');
  await clickTop(capPt);
  const marchBtn = page.locator('#info button[data-march]');
  if (!(await marchBtn.count())) throw new Error('forced march button missing for a fresh unit');
  await marchBtn.click();
  const marched = await page.evaluate(() => {
    const st = window.__game.getState();
    const c = st.cities.find((x) => x.owner === 0 && x.capital);
    const u = st.units.find((x) => x.q === c.q && x.r === c.r);
    return { hp: u.hp, moves: u.movesLeft, marched: u.marched, line: document.querySelector('#info .march')?.textContent || '',
      btn: !!document.querySelector('#info button[data-march]') };
  });
  if (marched.hp !== 6 || marched.moves !== 3 || marched.marched !== true || !/Forced march: \+1 move/.test(marched.line) || marched.btn) {
    throw new Error(`forced march: ${JSON.stringify(marched)}`);
  }
  await page.locator('#info .march').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'artifacts/screenshot-march.png' });
  await page.evaluate(() => window.scrollTo(0, 0));

  // perks: the unit in the capital is promoted to Veteran, the panel offers the perks, Drill raises its attack
  await page.evaluate(() => {
    const st = window.__game.getState();
    const c = st.cities.find((x) => x.owner === 0 && x.capital);
    const u = st.units.find((x) => x.q === c.q && x.r === c.r);
    u.xp = 3; delete u.perks;
    window.__game.refresh();
  });
  const perkBtns = await page.locator('#info button[data-perk]').count();
  if (perkBtns !== 4) throw new Error(`perks: expected 4 perk buttons, got ${perkBtns}`);
  const advisorPerk = await page.evaluate(() => document.getElementById('advisor').textContent.includes('choose a perk'));
  if (!advisorPerk) throw new Error('perks: the advisor does not mention the perk choice');
  await page.locator('#info .perk-btns').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'artifacts/screenshot-perks.png' });
  await page.locator('#info button[data-perk="drill"]').click();
  const learned = await page.evaluate(() => {
    const st = window.__game.getState();
    const c = st.cities.find((x) => x.owner === 0 && x.capital);
    const u = st.units.find((x) => x.q === c.q && x.r === c.r);
    return { perks: u.perks, line: document.querySelector('#info .perks')?.textContent || '', btns: document.querySelectorAll('#info button[data-perk]').length,
      moves: u.movesLeft };
  });
  if (JSON.stringify(learned.perks) !== '["drill"]' || !learned.line.includes('Drill') || learned.btns || learned.moves !== 3) {
    throw new Error(`perks: ${JSON.stringify(learned)}`);
  }
  await page.evaluate(() => window.scrollTo(0, 0));

  // hit and run: the unit in the capital becomes a fresh horseman, strikes an enemy warrior next to it by a click
  // and keeps 3 moves to pull back (panel line), but has no second attack
  const raidFoe = await page.evaluate(async () => {
    const rnd = await import('./src/render.js');
    const g = await import('./src/game.js');
    const st = window.__game.getState();
    const c = st.cities.find((x) => x.owner === 0 && x.capital);
    const u = st.units.find((x) => x.q === c.q && x.r === c.r);
    Object.assign(u, { type: 'horseman', hp: 10, movesLeft: 4, hasAttacked: false, moved: false });
    delete u.marched;
    const spot = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]].map(([dq, dr]) => ({ q: c.q + dq, r: c.r + dr }))
      .find((p) => g.isPassable(st, p.q, p.r) && !g.unitAt(st, p.q, p.r) && !g.cityAt(st, p.q, p.r));
    const foe = g.spawnUnit(st, 'warrior', 1, spot.q, spot.r);
    g.drainEvents(st);
    window.__game.refresh();
    const p = rnd.tileCenter(spot.q, spot.r);
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    return { id: foe.id, unitId: u.id, x: rect.left + p.x * k, y: rect.top + p.y * k };
  });
  await page.keyboard.press('Escape');
  await clickTop(capPt);
  await page.mouse.click(raidFoe.x, raidFoe.y);
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 10000 });
  const hitRun = await page.evaluate((id) => {
    const st = window.__game.getState();
    const u = st.units.find((x) => x.id === id);
    return u && { attacked: u.hasAttacked, moves: u.movesLeft, raided: u.raided, line: document.querySelector('#info .march')?.textContent || '' };
  }, raidFoe.unitId);
  if (!hitRun || !hitRun.attacked || hitRun.moves !== 3 || hitRun.raided !== true || !/Hit and run: 3 move left to pull back/.test(hitRun.line)) {
    throw new Error(`hit and run: ${JSON.stringify(hitRun)}`);
  }
  await page.locator('#info .march').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'artifacts/screenshot-raid.png' });
  await page.evaluate((id) => {
    const st = window.__game.getState();
    st.units = st.units.filter((u) => u.id !== id); // the test enemy leaves again
    window.__game.refresh();
    window.scrollTo(0, 0);
  }, raidFoe.id);

  // pursuit: the unit in the capital as a fresh warrior destroys a weak enemy next to it, the panel offers the
  // advance and a click on the freed tile steps there for free; afterwards it goes back as it was
  const chase = await page.evaluate(async () => {
    const rnd = await import('./src/render.js');
    const g = await import('./src/game.js');
    const st = window.__game.getState();
    const c = st.cities.find((x) => x.owner === 0 && x.capital);
    const u = st.units.find((x) => x.q === c.q && x.r === c.r);
    const saved = JSON.parse(JSON.stringify(u));
    Object.assign(u, { type: 'warrior', hp: 10, movesLeft: 2, hasAttacked: false, moved: false });
    delete u.raided;
    const spot = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]].map(([dq, dr]) => ({ q: c.q + dq, r: c.r + dr }))
      .find((p) => g.isPassable(st, p.q, p.r) && !g.unitAt(st, p.q, p.r) && !g.cityAt(st, p.q, p.r));
    const foe = g.spawnUnit(st, 'scout', 1, spot.q, spot.r);
    foe.hp = 1;
    g.drainEvents(st);
    window.__game.refresh();
    const p = rnd.tileCenter(spot.q, spot.r);
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    return { saved, spot, unitId: u.id, x: rect.left + p.x * k, y: rect.top + p.y * k };
  });
  await page.keyboard.press('Escape');
  await clickTop(capPt);
  await page.mouse.click(chase.x, chase.y);
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 10000 });
  const offered = await page.evaluate((id) => {
    const u = window.__game.getState().units.find((x) => x.id === id);
    return u && { pursuit: u.pursuit, line: [...document.querySelectorAll('#info .march')].map((e) => e.textContent).join(' ') };
  }, chase.unitId);
  if (!offered || !offered.pursuit || !/Pursuit: click the freed tile/.test(offered.line)) throw new Error(`pursuit: ${JSON.stringify(offered)}`);
  await page.mouse.click(chase.x, chase.y);
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 10000 });
  const advanced = await page.evaluate((id) => {
    const u = window.__game.getState().units.find((x) => x.id === id);
    return u && { q: u.q, r: u.r, pursuit: u.pursuit ?? null, moves: u.movesLeft };
  }, chase.unitId);
  if (!advanced || advanced.q !== chase.spot.q || advanced.r !== chase.spot.r || advanced.pursuit !== null || advanced.moves !== 0) {
    throw new Error(`pursuit advance: ${JSON.stringify(advanced)}`);
  }
  await page.evaluate((saved) => {
    const st = window.__game.getState();
    const u = st.units.find((x) => x.id === saved.id);
    for (const k of Object.keys(u)) delete u[k];
    Object.assign(u, saved);
    window.__game.refresh();
    window.scrollTo(0, 0);
  }, chase.saved);

  // ? opens the shortcut overlay, Esc closes it
  await page.keyboard.press('?');
  if (!(await page.evaluate(() => document.getElementById('keys-dialog').open))) throw new Error('? did not open the shortcuts');
  await page.screenshot({ path: 'artifacts/screenshot-keys.png' });
  await page.keyboard.press('Escape');
  if (await page.evaluate(() => document.getElementById('keys-dialog').open)) throw new Error('Esc did not close the shortcuts');

  // key 6 recruits a scout; its symbol is drawn and it never enters a foreign city
  await page.evaluate(() => {
    const st = window.__game.getState();
    const c = st.cities.find((x) => x.owner === 0 && x.capital);
    st.units = st.units.filter((u) => u.q !== c.q || u.r !== c.r);
    window.__game.refresh();
  });
  await clickTop(capPt);
  await page.keyboard.press('6');
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 5000 });
  const scout = await page.evaluate(() => {
    const st = window.__game.getState();
    const c = st.cities.find((x) => x.owner === 0 && x.capital);
    const u = st.units.find((x) => x.q === c.q && x.r === c.r);
    return u && u.type;
  });
  if (scout !== 'scout') throw new Error(`key 6 did not recruit a scout: ${scout}`);
  // the city is occupied now, so the scout button is an order button – it keeps the unit description
  const scoutTitle = await page.getAttribute('#info button[data-order="scout"]', 'title');
  if (!scoutTitle || !scoutTitle.includes('cannot capture cities')) throw new Error(`scout button title: ${scoutTitle}`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: 'artifacts/screenshot-scout.png' });

  // upgrade: next turn the scout (ready to act, gold to spare) is retrained as a horseman from the panel
  await page.evaluate(() => {
    const st = window.__game.getState();
    const c = st.cities.find((x) => x.owner === 0 && x.capital);
    const u = st.units.find((x) => x.q === c.q && x.r === c.r);
    u.movesLeft = 3; u.hasAttacked = false; u.moved = false; u.xp = 3;
    st.gold[0] = 60;
    window.__game.refresh();
  });
  await page.keyboard.press('Escape');
  await clickTop(capPt);
  await page.waitForSelector('#info button[data-upgrade="horseman"]:not([disabled])', { timeout: 3000 });
  await page.$eval('#info button[data-upgrade]', (b) => b.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'artifacts/screenshot-upgrade.png' });
  await page.click('#info button[data-upgrade="horseman"]');
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 5000 });
  const upgraded = await page.evaluate(() => {
    const st = window.__game.getState();
    const c = st.cities.find((x) => x.owner === 0 && x.capital);
    const u = st.units.find((x) => x.q === c.q && x.r === c.r);
    return { type: u && u.type, xp: u && u.xp, moves: u && u.movesLeft, gold: st.gold[0],
      buttons: document.querySelectorAll('#info button[data-upgrade]').length };
  });
  if (upgraded.type !== 'horseman' || upgraded.xp !== 3 || upgraded.moves !== 0 || upgraded.gold >= 60 || upgraded.buttons) {
    throw new Error(`upgrade from the panel failed: ${JSON.stringify(upgraded)}`);
  }

  // disband: the retrained horseman is dismissed from the panel – first press arms, second press disbands
  const goldBefore = upgraded.gold;
  await page.click('#info button[data-disband]');
  const armedText = await page.textContent('#info button[data-disband]');
  if (!armedText.includes('Really disband?') || !armedText.includes('+6 gold')) throw new Error(`disband did not ask first: ${armedText}`);
  await page.$eval('#info button[data-disband]', (b) => b.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'artifacts/screenshot-disband.png' });
  await page.click('#info button[data-disband]');
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 5000 });
  const disbanded = await page.evaluate(() => {
    const st = window.__game.getState();
    const c = st.cities.find((x) => x.owner === 0 && x.capital);
    return { unit: !!st.units.find((x) => x.q === c.q && x.r === c.r), gold: st.gold[0],
      recruit: !!document.querySelector('#info button[data-buy="warrior"]:not([disabled])') };
  });
  if (disbanded.unit || disbanded.gold !== goldBefore + 6 || !disbanded.recruit) {
    throw new Error(`disband from the panel failed: ${JSON.stringify(disbanded)}`);
  }

  // sound toggle
  await page.click('#sound');
  if ((await page.getAttribute('#sound', 'aria-pressed')) !== 'false') throw new Error('sound cannot be turned off');
  await page.click('#sound');

  // new game dialog: hard difficulty without fog
  await page.click('#new-game');
  await page.waitForSelector('#new-game-dialog[open]');
  await page.check('input[name="difficulty"][value="hard"]');
  await page.uncheck('input[name="fog"]');
  // map number: an invalid one keeps the dialog open, "Current map" fills in this game's number
  const curSeed = await page.evaluate(() => window.__game.getState().seed);
  await page.click('#seed-current');
  if ((await page.inputValue('#seed-input')) !== String(curSeed)) throw new Error('"Current map" did not fill the map number');
  await page.fill('#seed-input', 'abc');
  await page.click('#start-game');
  if (!(await page.evaluate(() => document.getElementById('new-game-dialog').open))) throw new Error('invalid map number was accepted');
  await page.fill('#seed-input', '4242');
  await page.screenshot({ path: 'artifacts/screenshot-dialog.png' });
  await page.click('#start-game');
  await page.waitForFunction(() => window.__game.getState().difficulty === 'hard', null, { timeout: 2000 }).catch(() => {});
  const opts = await page.evaluate(() => {
    const s = window.__game.getState();
    return { d: s.difficulty, fog: s.fog, seed: s.seed, open: document.getElementById('new-game-dialog').open };
  });
  if (opts.d !== 'hard' || opts.fog !== false || opts.seed !== 4242 || opts.open) throw new Error(`new game dialog: ${JSON.stringify(opts)}`);

  // daily challenge: the dialog names today's map, the button starts it, the side panel says so
  await page.click('#new-game');
  await page.waitForSelector('#new-game-dialog[open]');
  const dailyExpect = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const day = g.dailyDay();
    return { day, opts: g.dailyChallenge(day), text: g.dailyText(day), date: g.dailyDate(day) };
  });
  const dailyInfo = await page.textContent('#daily-info');
  if (!dailyInfo.startsWith(`${dailyExpect.date}: ${dailyExpect.text}.`) || !dailyInfo.includes('Not played yet')) throw new Error(`daily info: ${dailyInfo}`);
  await page.screenshot({ path: 'artifacts/screenshot-daily.png' });
  await page.click('#daily-start');
  const daily = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const s = window.__game.getState();
    return { seed: s.seed, d: s.difficulty, f: s.factions[0], fog: s.fog, of: g.dailyOf(s, g.dailyDay()),
      open: document.getElementById('new-game-dialog').open, hint: document.querySelector('.daily-hint')?.textContent || '' };
  });
  if (daily.seed !== dailyExpect.opts.seed || daily.d !== dailyExpect.opts.difficulty || daily.f !== dailyExpect.opts.faction
    || daily.fog !== true || daily.of !== dailyExpect.day || daily.open || daily.hint !== `📅 Daily challenge of ${dailyExpect.date}`) {
    throw new Error(`daily challenge start: ${JSON.stringify(daily)}`);
  }
  const prefsAfter = await page.evaluate(() => JSON.parse(localStorage.getItem('game123-prefs') || '{}'));
  if (prefsAfter.difficulty !== 'hard' || prefsAfter.fog !== false) throw new Error(`daily challenge changed the saved dialog choices: ${JSON.stringify(prefsAfter)}`);

  // challenge week: 7 day buttons, today last and marked; a past day starts that day's challenge
  await page.click('#new-game');
  await page.waitForSelector('#new-game-dialog[open]');
  const weekView = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const rows = g.dailyWeek(g.dailyDay(), [], []);
    const btns = [...document.querySelectorAll('#daily-week .daily-day')];
    return { days: btns.map((b) => b.dataset.day), want: rows.map((r) => r.day), tips: btns.map((b) => b.title),
      wantTips: rows.map((r) => g.dailyWeekTip(r)), today: btns.map((b) => b.classList.contains('today')),
      open: btns.every((b) => b.classList.contains('open')), overflow: document.documentElement.scrollWidth > window.innerWidth };
  });
  if (JSON.stringify(weekView.days) !== JSON.stringify(weekView.want) || JSON.stringify(weekView.tips) !== JSON.stringify(weekView.wantTips)
    || weekView.today.lastIndexOf(true) !== 6 || weekView.today.indexOf(true) !== 6 || !weekView.open || weekView.overflow) {
    throw new Error(`challenge week: ${JSON.stringify(weekView)}`);
  }
  await page.screenshot({ path: 'artifacts/screenshot-daily-week.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  const weekPhone = await page.evaluate(() => {
    const box = document.getElementById('daily-week').getBoundingClientRect();
    const row = document.querySelector('.daily-row').getBoundingClientRect();
    return { fits: box.right <= row.right + 0.5 && box.left >= row.left - 0.5, overflow: document.documentElement.scrollWidth > window.innerWidth };
  });
  if (!weekPhone.fits || weekPhone.overflow) throw new Error(`challenge week on a phone: ${JSON.stringify(weekPhone)}`);
  await page.screenshot({ path: 'artifacts/screenshot-daily-week-mobile.png' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.click(`#daily-week .daily-day[data-day="${weekView.want[0]}"]`);
  const past = await page.evaluate(async (day) => {
    const g = await import('./src/game.js');
    const s = window.__game.getState();
    return { of: g.dailyOf(s, g.dailyDay()), seed: s.seed, want: g.dailyChallenge(day).seed, date: g.dailyDate(day),
      open: document.getElementById('new-game-dialog').open, hint: document.querySelector('.daily-hint')?.textContent || '' };
  }, weekView.want[0]);
  if (past.of !== weekView.want[0] || past.seed !== past.want || past.open || past.hint !== `📅 Daily challenge of ${past.date}`) {
    throw new Error(`past challenge start: ${JSON.stringify(past)}`);
  }

  // challenge codes: the dialog shows this game's code; a friend's pasted share text shows their game and plays it
  await page.click('#new-game');
  await page.waitForSelector('#new-game-dialog[open]');
  const friend = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const o = { seed: 4242, size: 'small', faction: 'horde', aiFaction: 'forest', difficulty: 'easy', fog: false, happenings: true, seasons: false };
    return { o, code: g.challengeCode(o), text: g.challengeText(o), mine: g.challengeCode(g.challengeOf(window.__game.getState())),
      shown: document.getElementById('challenge-current').textContent, box: document.getElementById('challenge-box').hidden };
  });
  if (friend.shown !== `This game's challenge code: ${friend.mine}` || !friend.box) throw new Error(`challenge code in the dialog: ${JSON.stringify(friend)}`);
  await page.fill('#seed-input', `Hex Realm – map 4242 ☠ Defeat in round 9 🏅 312 points · ⚔ 3 destroyed 🎯 Play the same game: ${friend.code} 🟥🟥`);
  await page.waitForSelector('#challenge-box:not([hidden])');
  await page.evaluate(() => document.getElementById('challenge-box').scrollIntoView({ block: 'center' }));
  const info = await page.textContent('#challenge-info');
  if (!info.startsWith(friend.text)) throw new Error(`challenge info: ${info}`);
  // the friend's result came along: the score to beat
  const rivalBox = await page.evaluate(() => ({ hidden: document.getElementById('challenge-rival').hidden, text: document.getElementById('challenge-rival').textContent }));
  if (rivalBox.hidden || rivalBox.text !== '🥊 Their result: 312 points (defeat in round 9) – try to beat it.') throw new Error(`rival in the dialog: ${JSON.stringify(rivalBox)}`);
  await page.screenshot({ path: 'artifacts/screenshot-challenge.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => document.getElementById('challenge-box').scrollIntoView({ block: 'center' }));
  if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) throw new Error('challenge box: sideways scroll on a phone');
  await page.screenshot({ path: 'artifacts/screenshot-challenge-mobile.png' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.click('#challenge-start');
  await page.waitForFunction(() => window.__game.getState().seed === 4242, null, { timeout: 2000 }).catch(() => {});
  const played = await page.evaluate(async (o) => {
    const g = await import('./src/game.js');
    const s = window.__game.getState();
    const hint = document.querySelector('.rival-hint');
    return { same: g.gameKey(s) === g.gameKey(g.createGame(o)), open: document.getElementById('new-game-dialog').open,
      prefs: JSON.parse(localStorage.getItem('game123-prefs') || '{}'), rival: s.rival, hint: hint && hint.textContent };
  }, friend.o);
  if (!played.same || played.open || played.prefs.difficulty !== 'hard') throw new Error(`challenge start: ${JSON.stringify(played)}`);
  if (JSON.stringify(played.rival) !== JSON.stringify({ won: false, turn: 9, score: 312 })
    || played.hint !== "🥊 To beat: your friend's 312 points (defeat in round 9)") throw new Error(`rival kept in the game: ${JSON.stringify(played)}`);
  await page.screenshot({ path: 'artifacts/screenshot-rival.png' });
  // a challenge link opens the dialog with the game ready (the address is cleaned); "Start game" plays it
  const linkCode = await page.evaluate(async () => (await import('./src/game.js')).challengeCode({ seed: 77, size: 'medium', faction: 'forest', aiFaction: 'kingdom', difficulty: 'normal', fog: true, happenings: false, seasons: true }));
  await page.goto('about:blank'); // a fresh load (a hash-only change of the same address wouldn't reload)
  await page.goto(`${url}#play=${linkCode}`);
  await page.waitForSelector('#new-game-dialog[open]');
  const linked = await page.evaluate(() => ({ value: document.getElementById('seed-input').value, box: document.getElementById('challenge-box').hidden, hash: location.hash }));
  if (linked.value !== linkCode || linked.box || linked.hash) throw new Error(`challenge link: ${JSON.stringify(linked)}`);
  await page.click('#start-game');
  await page.waitForFunction(() => window.__game.getState().seed === 77, null, { timeout: 2000 }).catch(() => {});
  const fromLink = await page.evaluate(() => { const s = window.__game.getState(); return { seed: s.seed, f: s.factions.join('/'), events: s.happenings, open: document.getElementById('new-game-dialog').open, rival: s.rival }; });
  if (fromLink.seed !== 77 || fromLink.f !== 'forest/kingdom' || fromLink.events || fromLink.open || fromLink.rival !== null) throw new Error(`challenge link start: ${JSON.stringify(fromLink)}`);

  // heroes: a unit promoted to Veteran by a kill gets a name, shown in the unit panel and the army list
  await page.evaluate(() => window.__game.newGame(31, { happenings: false, fog: false }));
  await page.evaluate(() => window.__game.nextUnit());
  const hero = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const { neighbors } = await import('./src/hex.js');
    const w = window.__game;
    const st = w.getState();
    const u = st.units.find((x) => x.id === w.selectedId());
    const spot = neighbors(u.q, u.r).find((n) => g.isFree(st, n.q, n.r) && !g.cityAt(st, n.q, n.r));
    const foe = g.spawnUnit(st, 'warrior', 1, spot.q, spot.r);
    foe.hp = 1;
    u.xp = 2;
    g.attack(st, u.id, foe.id);
    g.drainEvents(st);
    document.getElementById('army-panel').open = true;
    w.refresh();
    return { name: u.name, kills: u.kills, panel: document.querySelector('#info .hero')?.textContent || '',
      army: document.getElementById('army').textContent, info: document.getElementById('info').textContent };
  });
  if (!hero.name || hero.kills !== 1 || hero.panel !== hero.name || !hero.army.includes(hero.name) || !hero.info.includes('1 kill')) {
    throw new Error(`heroes: ${JSON.stringify(hero)}`);
  }
  await page.screenshot({ path: 'artifacts/screenshot-hero.png' });
  await page.evaluate(() => { document.getElementById('army-panel').open = false; });

  // inspiration: an own unit next to the selected hero gets the gold badge and the tooltip names the hero
  const muse = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const { neighbors } = await import('./src/hex.js');
    const rnd = await import('./src/render.js');
    const w = window.__game;
    const st = w.getState();
    const h = st.units.find((x) => x.id === w.selectedId());
    const spot = neighbors(h.q, h.r).find((n) => g.isFree(st, n.q, n.r) && !g.cityAt(st, n.q, n.r));
    const pal = g.spawnUnit(st, 'spearman', 0, spot.q, spot.r);
    w.refresh();
    const c = rnd.tileCenter(pal.q, pal.r);
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    return { inspired: g.inspiredUnits(st, h).map((x) => x.id), pal: pal.id, name: h.name, x: rect.left + c.x * k, y: rect.top + c.y * k };
  });
  const museInfo = await page.textContent('#info');
  if (!/Inspires \d+ units? next to it/.test(museInfo)) throw new Error(`inspiration: panel "${museInfo}"`);
  if (!muse.inspired.includes(muse.pal)) throw new Error(`inspiration: ${JSON.stringify(muse)}`);
  await page.screenshot({ path: 'artifacts/screenshot-inspire.png' });
  await page.mouse.move(muse.x, muse.y);
  const museTip = await page.textContent('#tooltip');
  if (!museTip.includes(`inspired by ${muse.name}`)) throw new Error(`inspiration: tooltip "${museTip}"`);

  // game over: small map played out by the AI for both players, then the statistics screen
  await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const ai = await import('./src/ai.js');
    window.__game.newGame(3, { size: 'small', fog: false });
    const st = window.__game.getState();
    st.rival = { won: true, turn: 25, score: 500 }; // a friend's result to beat (as if pasted with the challenge)
    for (let i = 0; i < 400 && st.winner === null; i++) { ai.runAITurn(st); g.endTurn(st); }
    g.drainEvents(st);
    window.__game.refresh();
  });
  const end = await page.evaluate(() => ({
    winner: window.__game.getState().winner,
    banner: !document.getElementById('banner').hidden,
    statsOpen: document.getElementById('stats-panel').open,
    charts: document.querySelectorAll('#stats svg.chart').length,
    hall: document.querySelector('#stats .hall')?.textContent || '',
    timeline: [...document.querySelectorAll('#stats .timeline li')].map((li) => li.textContent),
    marks: document.querySelectorAll('#stats svg.chart .mark').length,
  }));
  if (end.winner === null || !end.banner || !end.statsOpen || end.charts !== 2 || !end.hall || end.hall.includes('Revealed')) {
    throw new Error(`game over / statistics: ${JSON.stringify(end)}`);
  }
  // war timeline: first blood and the victory are listed, the strength chart carries markers
  if (!end.timeline.some((t) => t.includes('First blood')) || !/won the war/.test(end.timeline[end.timeline.length - 1] || '') || end.marks < 2) {
    throw new Error(`war timeline: ${JSON.stringify({ timeline: end.timeline, marks: end.marks })}`);
  }
  // final score: on the banner and at the top of the statistics; the game goes into the records
  const scored = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const st = window.__game.getState();
    let records = [];
    try { records = JSON.parse(localStorage.getItem('game123-records') || '[]'); } catch { /* none */ }
    return {
      total: g.gameScore(st, 0).total,
      key: g.gameKey(st),
      banner: document.getElementById('banner-text').textContent,
      first: document.querySelector('#stats h4')?.textContent || '',
      shown: document.querySelector('#stats .score-total b')?.textContent || '',
      lines: document.querySelectorAll('#stats .score-lines li').length,
      rows: [...document.querySelectorAll('#stats .records li')].map((li) => ({ text: li.textContent, mine: li.classList.contains('this-game') })),
      records,
    };
  });
  if (!scored.banner.includes(`🏅 Score ${scored.total}`) || !scored.banner.includes('a new best!') || scored.first !== '🏅 Score'
    || scored.shown !== String(scored.total) || scored.lines < 2 || scored.records.length !== 1 || scored.records[0].game !== scored.key
    || scored.rows.length !== 1 || !scored.rows[0].mine || !scored.rows[0].text.startsWith(`${scored.total} point`)) {
    throw new Error(`final score / records: ${JSON.stringify(scored)}`);
  }
  // medals: what the game earned is collected in the browser, named on the banner and listed in the statistics
  const medals = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const st = window.__game.getState();
    let stored = {};
    try { stored = JSON.parse(localStorage.getItem('game123-medals') || '{}'); } catch { /* none */ }
    return {
      earned: g.earnedMedals(st, 0),
      bannerPart: g.medalBannerText(g.earnedMedals(st, 0)),
      banner: document.getElementById('banner-text').textContent,
      stored: Object.keys(stored),
      rows: document.querySelectorAll('#stats .medals li').length,
      held: [...document.querySelectorAll('#stats .medals li.held.fresh')].length,
      heading: [...document.querySelectorAll('#stats h4')].map((h) => h.textContent).find((t) => t.startsWith('🎖')) || '',
    };
  });
  if (medals.rows !== 8 || JSON.stringify(medals.stored) !== JSON.stringify(medals.earned) || medals.held !== medals.earned.length
    || medals.heading !== `🎖 Medals ${medals.earned.length} of 8` || (medals.bannerPart && !medals.banner.includes(medals.bannerPart))) {
    throw new Error(`medals: ${JSON.stringify(medals)}`);
  }
  // career: the finished game is remembered and summed up under the records
  const career = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    let stored = [];
    try { stored = JSON.parse(localStorage.getItem('game123-career') || '[]'); } catch { /* none */ }
    return {
      stored,
      key: g.gameKey(window.__game.getState()),
      expected: g.careerLines(g.careerSummary(stored)),
      lines: [...document.querySelectorAll('#stats .career li')].map((li) => li.textContent),
      heading: [...document.querySelectorAll('#stats h4')].some((h) => h.textContent === '📜 Career'),
    };
  });
  if (career.stored.length !== 1 || career.stored[0].game !== career.key || !career.heading || career.lines.length < 4
    || JSON.stringify(career.lines) !== JSON.stringify(career.expected) || !career.lines[0].startsWith('1 game finished')) {
    throw new Error(`career: ${JSON.stringify(career)}`);
  }
  // share result: the button under the score puts the game's share text under it, selected (copied when allowed)
  if (await page.locator('#share-text').isVisible()) throw new Error('share text shown before the button is pressed');
  await page.click('#share-btn');
  await page.waitForFunction(() => document.getElementById('share-status')?.textContent);
  const shared = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const { GAME_VERSION } = await import('./src/version.js');
    const box = document.getElementById('share-text');
    return {
      value: box.value,
      expected: g.shareText(window.__game.getState(), { today: g.dailyDay(), version: GAME_VERSION, url: location.href.split('#')[0] }),
      visible: !box.hidden && box.offsetHeight > 0,
      selected: box.selectionEnd - box.selectionStart === box.value.length,
      status: document.getElementById('share-status').textContent,
    };
  });
  if (!shared.value || shared.value !== shared.expected || !shared.visible || !shared.selected
    || !/^Hex Realm v[\d.]+ – map 3\n🏆 Victory in round \d+/.test(shared.value) || !/[🟩🟨🟥]{2,}$/u.test(shared.value) || !/\n🎯 Play the same game: http:\/\/[^\n]+#play=HEX-3-[a-z]{4}\d[a-z]\n/.test(shared.value) || !/paste|Copy/.test(shared.status)) {
    throw new Error(`share result: ${JSON.stringify(shared)}`);
  }
  // the friend's result: the banner, the statistics and the share text say how it went
  const rivalEnd = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const line = g.rivalLine(g.rivalOutcome(window.__game.getState()));
    return { line, share: g.rivalShareLine(g.rivalOutcome(window.__game.getState())), banner: document.getElementById('banner-text').textContent,
      stats: document.querySelector('#stats .rival-result')?.textContent || '' };
  });
  if (!rivalEnd.line.startsWith('🥊') || !rivalEnd.banner.endsWith(` ${rivalEnd.line}`) || rivalEnd.stats !== rivalEnd.line
    || !shared.value.includes(`\n${rivalEnd.share}\n🎯`)) throw new Error(`rival at the end: ${JSON.stringify(rivalEnd)}`);
  await page.evaluate(() => document.querySelector('#stats .share').scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'artifacts/screenshot-share.png' });
  await page.evaluate(() => document.querySelector('#stats .medals').scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'artifacts/screenshot-medals.png' });
  await page.screenshot({ path: 'artifacts/screenshot-end.png', fullPage: true });
  await page.evaluate(() => document.querySelector('#stats .timeline').scrollIntoView());
  await page.screenshot({ path: 'artifacts/screenshot-timeline.png' });

  // mobile width – no horizontal scroll
  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  if (overflow) throw new Error('horizontal scroll on mobile');
  await page.screenshot({ path: 'artifacts/screenshot-mobile.png', fullPage: true });
  await page.evaluate(() => document.querySelector('#stats .medals').scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'artifacts/screenshot-medals-mobile.png' });
  await page.evaluate(() => document.querySelector('#stats .share').scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'artifacts/screenshot-share-mobile.png' });

  // "Same map again" on the game-over banner restarts the same map with the same settings
  // (looted ruins, pillaged resources, built roads, felled forests, planted saplings, farms, stockades and beacons are the only changes a game makes to its map – undo them before comparing)
  const endTiles = await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(window.__game.getState().tiles)
    .map(([k, t]) => {
      const { ruinGone, pillagedUntil, roadBuilt, felled, sapling, planted, farm, stockade, beacon, ...rest } = t;
      if (roadBuilt) delete rest.road;
      if (felled) rest.terrain = 'forest';
      if (planted) rest.terrain = 'plains';
      return [k, ruinGone ? { ...rest, ruin: true } : rest];
    }))));
  await page.click('#banner-again');
  const again = await page.evaluate(() => {
    const s = window.__game.getState();
    return { seed: s.seed, turn: s.turn, winner: s.winner, cols: s.cols, fog: s.fog, tiles: JSON.stringify(s.tiles), info: document.getElementById('info').textContent };
  });
  if (again.seed !== 3 || again.turn !== 1 || again.winner !== null || again.cols !== 10 || again.fog !== false || again.tiles !== endTiles) {
    throw new Error(`same map again: ${JSON.stringify({ ...again, tiles: again.tiles === endTiles })}`);
  }
  if (!again.info.includes('Map 3')) throw new Error(`map number not shown: ${again.info}`);

  // touch phone: zoomed map, tap = preview, second tap = move
  const touchCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const phone = await touchCtx.newPage();
  phone.on('pageerror', (e) => errors.push(`pageerror (touch): ${e.message}`));
  await phone.goto(url);
  await phone.waitForFunction(() => window.__game);
  await phone.waitForSelector('#new-game-dialog[open]', { timeout: 2000 });
  await phone.screenshot({ path: 'artifacts/screenshot-menu-mobile.png' });
  await phone.tap('#new-game-dialog button[value="cancel"]');
  await phone.evaluate(() => { window.__game.newGame(12345); window.__game.setAnimSpeed(0); });
  await phone.tap('#zoom');
  const tilePoint = (q, r) => phone.evaluate(async ([q, r]) => {
    const rnd = await import('./src/render.js');
    const st = window.__game.getState();
    const c = rnd.tileCenter(q, r);
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    return { x: rect.left + c.x * k, y: rect.top + c.y * k };
  }, [q, r]);
  const plan = await phone.evaluate(async () => {
    const g = await import('./src/game.js');
    const st = window.__game.getState();
    const u = st.units.find((x) => x.owner === 0 && x.type === 'archer') || st.units.find((x) => x.owner === 0);
    const [k] = g.reachable(st, u).keys();
    const [q, r] = k.split(',').map(Number);
    return { id: u.id, from: { q: u.q, r: u.r }, to: { q, r } };
  });
  let pt = await tilePoint(plan.from.q, plan.from.r);
  await phone.touchscreen.tap(pt.x, pt.y);
  if ((await phone.evaluate(() => window.__game.selectedId())) !== plan.id) throw new Error('touch: unit was not selected');
  pt = await tilePoint(plan.to.q, plan.to.r);
  await phone.touchscreen.tap(pt.x, pt.y);
  const afterFirst = await phone.evaluate((id) => window.__game.getState().units.find((u) => u.id === id), plan.id);
  if (afterFirst.q !== plan.from.q || afterFirst.r !== plan.from.r) throw new Error('touch: move happened without confirmation');
  if (!(await phone.$('#info .confirm'))) throw new Error('touch: confirmation prompt missing');
  await phone.screenshot({ path: 'artifacts/screenshot-touch.png' });
  await phone.touchscreen.tap(pt.x, pt.y);
  await phone.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 5000 });
  const afterSecond = await phone.evaluate((id) => window.__game.getState().units.find((u) => u.id === id), plan.id);
  if (afterSecond.q !== plan.to.q || afterSecond.r !== plan.to.r) throw new Error('touch: second tap did not move the unit');
  if (await phone.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) {
    throw new Error('touch: zoomed map caused horizontal page scroll');
  }
  // minimap: shown with the zoomed map, a tap on its right edge scrolls the map there
  const mm = await phone.evaluate(() => {
    const box = document.getElementById('minimap-box');
    const r = document.getElementById('minimap').getBoundingClientRect();
    return { hidden: box.hidden, text: document.getElementById('minimap-text').textContent, x: r.left, y: r.top, w: r.width, h: r.height,
      left: document.querySelector('.board-wrap').scrollLeft };
  });
  if (mm.hidden || mm.w < 100 || mm.h < 40 || !/Explored \d+ % of the map/.test(mm.text)) throw new Error(`minimap: ${JSON.stringify(mm)}`);
  await phone.touchscreen.tap(mm.x + mm.w - 3, mm.y + mm.h / 2);
  const mmAfter = await phone.evaluate(() => {
    const wrap = document.querySelector('.board-wrap');
    return { left: wrap.scrollLeft, max: wrap.scrollWidth - wrap.clientWidth, wide: document.documentElement.scrollWidth > window.innerWidth + 1 };
  });
  if (mmAfter.left < mmAfter.max - 2 || mmAfter.max <= 0 || mmAfter.wide) throw new Error(`minimap tap did not scroll: ${JSON.stringify({ mm, mmAfter })}`);
  await phone.screenshot({ path: 'artifacts/screenshot-minimap.png' });
  await phone.touchscreen.tap(mm.x + 3, mm.y + 3);
  // map pins: 📌 turns pin mode on, a tap on the unit's tile pins it (no selection, no move), another kind
  // changes it, the same kind takes it away; Done leaves pin mode and the pin stays on the map and minimap
  const pinTile = plan.to;
  await phone.evaluate(async ([q, r]) => {
    const rnd = await import('./src/render.js');
    const wrap = document.querySelector('.board-wrap');
    const c = rnd.tileCenter(q, r);
    const k = document.getElementById('board').clientWidth / rnd.canvasSize(window.__game.getState()).w;
    wrap.scrollTo({ left: c.x * k - wrap.clientWidth / 2, top: c.y * k - wrap.clientHeight / 2 });
    wrap.scrollIntoView({ block: 'nearest' });
  }, [pinTile.q, pinTile.r]);
  await phone.tap('#pins');
  if ((await phone.evaluate(() => window.__game.pinMode())) !== 'attack') throw new Error('pins: pin mode did not start');
  if (!(await phone.textContent('#info')).includes('Map pins')) throw new Error('pins: panel missing');
  const selBefore = await phone.evaluate(() => window.__game.selectedId());
  pt = await tilePoint(pinTile.q, pinTile.r);
  await phone.touchscreen.tap(pt.x, pt.y);
  let pins = await phone.evaluate(() => window.__game.getState().pins[0]);
  if (pins.length !== 1 || pins[0].q !== pinTile.q || pins[0].r !== pinTile.r || pins[0].kind !== 'attack') throw new Error(`pins: not placed ${JSON.stringify(pins)}`);
  if ((await phone.evaluate(() => window.__game.selectedId())) !== selBefore) throw new Error('pins: a pin tap changed the selection');
  const stand = await phone.evaluate((id) => window.__game.getState().units.find((u) => u.id === id), plan.id);
  if (stand.q !== pinTile.q || stand.r !== pinTile.r) throw new Error('pins: a pin tap moved the unit');
  await phone.tap('#info button[data-pin-kind="note"]');
  await phone.evaluate(() => document.querySelector('.board-wrap').scrollIntoView({ block: 'nearest' })); // the panel is below the map
  pt = await tilePoint(pinTile.q, pinTile.r);
  await phone.touchscreen.tap(pt.x, pt.y);
  pins = await phone.evaluate(() => window.__game.getState().pins[0]);
  if (pins.length !== 1 || pins[0].kind !== 'note') throw new Error(`pins: kind not changed ${JSON.stringify(pins)}`);
  const pinInfo = await phone.textContent('#info');
  if (!pinInfo.includes('★ Note pin now marks the tile') || !pinInfo.includes('1 of 6')) throw new Error(`pins: panel text ${pinInfo}`);
  if (await phone.isHidden('#pin-bar') || !(await phone.textContent('#pin-bar')).includes('Note pin')) throw new Error('pins: the bar above the map is missing');
  await phone.evaluate(() => window.scrollTo(0, 0));
  await phone.screenshot({ path: 'artifacts/screenshot-pins.png' });
  pt = await tilePoint(pinTile.q, pinTile.r);
  await phone.touchscreen.tap(pt.x, pt.y);
  if ((await phone.evaluate(() => window.__game.getState().pins[0].length)) !== 0) throw new Error('pins: second tap did not take it away');
  await phone.touchscreen.tap(pt.x, pt.y);
  await phone.tap('#info button[data-pin-done]');
  if ((await phone.evaluate(() => window.__game.pinMode())) !== null || !(await phone.isHidden('#pin-bar'))) throw new Error('pins: Done did not leave pin mode');
  if ((await phone.evaluate(() => window.__game.getState().pins[0].length)) !== 1) throw new Error('pins: the pin did not stay');
  // back to how the touch tests below expect the page: no pins, map and page scrolled to the top-left
  await phone.evaluate(() => {
    window.__game.getState().pins[0] = [];
    window.__game.refresh();
    document.querySelector('.board-wrap').scrollTo(0, 0);
    window.scrollTo(0, 0);
  });
  if (await phone.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) throw new Error('pins: page scrolls sideways');
  // touch attack: the first tap on an enemy shows the estimate with the combat breakdown under it
  const duelPlan = await phone.evaluate(async (id) => {
    const g = await import('./src/game.js');
    const hex = await import('./src/hex.js');
    const st = window.__game.getState();
    const u = st.units.find((x) => x.id === id);
    u.movesLeft = 2; u.hasAttacked = false; u.moved = false;
    const spot = hex.neighbors(u.q, u.r).find((n) => g.tileAt(st, n.q, n.r) && g.isFree(st, n.q, n.r)
      && !st.cities.some((c) => c.q === n.q && c.r === n.r));
    const foe = st.units.find((x) => x.owner === 1);
    foe.q = spot.q; foe.r = spot.r; foe.hp = 10; foe.fortified = false;
    window.__game.refresh();
    return { foe: spot, me: { q: u.q, r: u.r } };
  }, plan.id);
  pt = await tilePoint(duelPlan.me.q, duelPlan.me.r);
  await phone.touchscreen.tap(pt.x, pt.y);
  pt = await tilePoint(duelPlan.foe.q, duelPlan.foe.r);
  await phone.touchscreen.tap(pt.x, pt.y);
  const touchBd = await phone.evaluate(() => document.querySelector('#info .breakdown')?.innerText || '');
  if (!/^Attack: \w+ \d/.test(touchBd) || !touchBd.includes('Defense: ') || !/Damage 4 × /.test(touchBd)) {
    throw new Error(`touch: attack confirmation has no combat breakdown (${touchBd})`);
  }
  await phone.evaluate(() => document.querySelector('#info .breakdown').scrollIntoView({ block: 'center' }));
  await phone.screenshot({ path: 'artifacts/screenshot-breakdown-touch.png' });
  if (await phone.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) {
    throw new Error('touch: the combat breakdown caused horizontal page scroll');
  }
  await touchCtx.close();

  // random event: plague at the capital shows the notice banner and removes HP
  const plague = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    window.__game.newGame(777, { fog: false });
    const st = window.__game.getState();
    const cap = st.cities.find((c) => c.owner === 0);
    const ev = g.applyHappening(st, 0, 'plague', cap);
    window.__game.showNotice([ev]);
    return { hits: ev.hits.length, text: document.getElementById('notice').textContent,
      hidden: document.getElementById('notice').hidden };
  });
  if (plague.hidden || !plague.text.includes('Plague') || !plague.hits) throw new Error(`happening: ${JSON.stringify(plague)}`);
  await page.screenshot({ path: 'artifacts/screenshot-happening.png' });

  // enemy turn report: an enemy horseman destroys a weak own unit, the banner names the loss
  const report = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    window.__game.newGame(777, { fog: false });
    const st = window.__game.getState();
    const mine = st.units.find((u) => u.owner === 0);
    const foe = st.units.find((u) => u.owner === 1);
    const spot = Object.values(st.tiles).find((t) => g.isPassable(st, t.q, t.r) && !g.unitAt(st, t.q, t.r)
      && Math.max(Math.abs(t.q - mine.q), Math.abs(t.r - mine.r), Math.abs(t.q + t.r - mine.q - mine.r)) === 1);
    foe.type = 'horseman'; foe.q = spot.q; foe.r = spot.r; foe.movesLeft = 4; foe.hasAttacked = false;
    mine.hp = 1;
    st.current = 1;
    const before = g.cloneState(st);
    const ok = g.attack(st, foe.id, mine.id);
    const events = g.drainEvents(st);
    st.current = 0;
    window.__game.showReport(before, events);
    const el = document.getElementById('notice');
    const mark = window.__game.lossMarks()[0];
    return { ok, text: el.textContent, hidden: el.hidden, cls: el.className, marked: !!mark && mark.q === mine.q && mark.r === mine.r };
  });
  if (!report.ok || report.hidden || report.cls !== 'bad' || !report.text.startsWith('Enemy turn: you lost') || !report.marked) {
    throw new Error(`turn report: ${JSON.stringify(report)}`);
  }
  if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) {
    throw new Error('turn report: banner caused horizontal page scroll');
  }
  await page.screenshot({ path: 'artifacts/screenshot-report.png' });
  // new sightings: an enemy unit that turned up in sight during the enemy turn is named in the bar and gets an eye mark
  const sighting = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    window.__game.newGame(777, { fog: true });
    const st = window.__game.getState();
    const mine = st.units.find((u) => u.owner === 0);
    const vis = g.visibleTiles(st, 0);
    const spot = Object.values(st.tiles).find((t) => g.isPassable(st, t.q, t.r) && !g.unitAt(st, t.q, t.r) && !g.cityAt(st, t.q, t.r)
      && vis.has(`${t.q},${t.r}`) && Math.max(Math.abs(t.q - mine.q), Math.abs(t.r - mine.r), Math.abs(t.q + t.r - mine.q - mine.r)) === 2);
    st.current = 1;
    const before = g.cloneState(st);
    const foe = g.spawnUnit(st, 'horseman', 1, spot.q, spot.r);
    const events = g.drainEvents(st);
    st.current = 0;
    window.__game.showReport(before, events);
    const el = document.getElementById('notice');
    const marks = window.__game.sightMarks();
    return { text: el.textContent, hidden: el.hidden, cls: el.className, marks: marks.length, onFoe: marks[0] && marks[0].unitId === foe.id };
  });
  if (sighting.hidden || !sighting.text.includes('👁 An enemy Horseman came into sight') || sighting.cls !== '' || sighting.marks !== 1 || !sighting.onFoe) {
    throw new Error(`sighting: ${JSON.stringify(sighting)}`);
  }
  await page.screenshot({ path: 'artifacts/screenshot-sighting.png' });
  // the banner is cleared at the end of the turn (showNotice([]) is what ending the turn calls) – the marks go with it
  const sightCleared = await page.evaluate(() => { window.__game.showNotice([]); return window.__game.sightMarks().length; });
  if (sightCleared !== 0) throw new Error('sighting: the eye marks stayed after the banner was cleared');
  // enemy trails: a horseman riding out of the fog into sight leaves a red trail (cleared with the banner)
  const trail = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    window.__game.newGame(777, { fog: true });
    const st = window.__game.getState();
    const mine = st.units.find((u) => u.owner === 0);
    const vis = g.visibleTiles(st, 0);
    const dist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
    const free = (t) => g.isPassable(st, t.q, t.r) && !g.unitAt(st, t.q, t.r) && !g.cityAt(st, t.q, t.r);
    st.current = 1;
    for (const start of Object.values(st.tiles).filter((t) => free(t) && !vis.has(`${t.q},${t.r}`) && dist(t, mine) <= 4)) {
      const foe = g.spawnUnit(st, 'horseman', 1, start.q, start.r);
      foe.movesLeft = 4; // recruits can't move on the turn they appear
      const goal = Object.values(st.tiles).find((t) => free(t) && vis.has(`${t.q},${t.r}`) && g.pathTo(st, foe, t.q, t.r));
      if (!goal) { st.units = st.units.filter((u) => u.id !== foe.id); continue; }
      g.drainEvents(st);
      const before = g.cloneState(st);
      g.moveUnit(st, foe.id, goal.q, goal.r);
      const events = g.drainEvents(st);
      st.current = 0;
      window.__game.showReport(before, events);
      const tr = window.__game.tracks();
      return { n: tr.length, mine: tr[0] && tr[0].unitId === foe.id, steps: tr[0] && tr[0].steps, segs: tr[0] && tr[0].segments.length };
    }
    return { none: true };
  });
  if (trail.none || trail.n !== 1 || !trail.mine || !(trail.steps >= 1) || trail.segs !== 1) throw new Error(`trail: ${JSON.stringify(trail)}`);
  await page.screenshot({ path: 'artifacts/screenshot-trail.png' });
  if (await page.evaluate(() => { window.__game.showNotice([]); return window.__game.tracks().length; }) !== 0) {
    throw new Error('trail: the trails stayed after the banner was cleared');
  }
  // enemy headings: a horseman riding at the capital → a neutral ➹ warning in the bar, the heading kept until the banner goes
  const heading = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    window.__game.newGame(777, { fog: false });
    const st = window.__game.getState();
    const cap = st.cities.find((c) => c.owner === 0 && c.capital);
    const dist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
    const free = (t) => g.isPassable(st, t.q, t.r) && !g.unitAt(st, t.q, t.r) && !g.cityAt(st, t.q, t.r);
    st.current = 1;
    for (const start of Object.values(st.tiles).filter((t) => free(t) && dist(t, cap) === 5)) {
      const foe = g.spawnUnit(st, 'horseman', 1, start.q, start.r);
      foe.movesLeft = 4;
      const goal = Object.values(st.tiles).find((t) => free(t) && dist(t, cap) === 2 && g.pathTo(st, foe, t.q, t.r));
      if (!goal) { st.units = st.units.filter((u) => u.id !== foe.id); continue; }
      g.drainEvents(st);
      const before = g.cloneState(st);
      g.moveUnit(st, foe.id, goal.q, goal.r);
      if (foe.q !== goal.q || foe.r !== goal.r) { st.units = st.units.filter((u) => u.id !== foe.id); continue; }
      const events = g.drainEvents(st);
      st.current = 0;
      window.__game.showReport(before, events);
      const el = document.getElementById('notice');
      const hs = window.__game.headings();
      return { text: el.textContent, cls: el.className, n: hs.length, mine: hs[0] && hs[0].unitId === foe.id, city: hs[0] && hs[0].cityId === cap.id };
    }
    return { none: true };
  });
  if (heading.none || heading.n !== 1 || !heading.mine || !heading.city || !heading.text.includes('➹ An enemy Horseman is closing in on your capital (2 tiles away).') || heading.cls === 'bad') {
    throw new Error(`heading: ${JSON.stringify(heading)}`);
  }
  await page.screenshot({ path: 'artifacts/screenshot-heading.png' });
  if (await page.evaluate(() => { window.__game.showNotice([]); return window.__game.headings().length; }) !== 0) {
    throw new Error('heading: the headings stayed after the banner was cleared');
  }
  // ghost range: hovering a last-seen marker washes the tiles it could be on by now, the capital in reach gets named
  const ghostPt = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const rnd = await import('./src/render.js');
    window.__game.newGame(777, { fog: true });
    const st = window.__game.getState();
    const cap = st.cities.find((c) => c.owner === 0 && c.capital);
    const dist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
    const vis = g.visibleTiles(st, 0);
    // the land around the capital is known, the marker sits in the fog 4–5 tiles away, seen 1 turn ago
    for (const t of Object.values(st.tiles)) if (dist(t, cap) <= 7 && !st.explored[0].includes(`${t.q},${t.r}`)) st.explored[0].push(`${t.q},${t.r}`);
    const spot = Object.values(st.tiles).find((t) => g.isPassable(st, t.q, t.r) && !g.unitAt(st, t.q, t.r) && !g.cityAt(st, t.q, t.r)
      && !vis.has(`${t.q},${t.r}`) && dist(t, cap) >= 4 && dist(t, cap) <= 5);
    st.turn = 3;
    st.sightings[0] = [{ unitId: 4242, type: 'horseman', owner: 1, q: spot.q, r: spot.r, hp: 10, turn: 2 }];
    window.__game.refresh();
    window.scrollTo(0, 0);
    const c = rnd.tileCenter(spot.q, spot.r);
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    return { x: rect.left + c.x * k, y: rect.top + c.y * k, cap: cap.name };
  });
  await page.mouse.move(ghostPt.x, ghostPt.y);
  const ghostView = await page.evaluate(() => window.__game.ghostRange());
  const ghostRangeTip = await page.textContent('#tooltip');
  if (!ghostView || ghostView.turns !== 2 || ghostView.tiles < 10 || !ghostView.cities.includes(ghostPt.cap)
    || !ghostRangeTip.includes(`🕰 By the end of the enemy's next turn it could be on any of ${ghostView.tiles} known tiles – it could reach ${ghostPt.cap}.`)) {
    throw new Error(`ghost range: ${JSON.stringify(ghostView)} / "${ghostRangeTip}"`);
  }
  await page.screenshot({ path: 'artifacts/screenshot-ghost.png' });
  await page.mouse.move(2, 2);
  // replay of the enemy turn: the banner offers it, the button replays the attack on a copy, the map snaps back
  const replay = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    window.__game.newGame(777, { fog: false });
    window.__game.setAnimSpeed(3);
    const st = window.__game.getState();
    const mine = st.units.find((u) => u.owner === 0);
    const foe = st.units.find((u) => u.owner === 1);
    const spot = Object.values(st.tiles).find((t) => g.isPassable(st, t.q, t.r) && !g.unitAt(st, t.q, t.r)
      && Math.max(Math.abs(t.q - mine.q), Math.abs(t.r - mine.r), Math.abs(t.q + t.r - mine.q - mine.r)) === 1);
    foe.type = 'horseman'; foe.q = spot.q; foe.r = spot.r; foe.movesLeft = 4; foe.hasAttacked = false;
    mine.hp = 1;
    st.current = 1;
    const before = g.cloneState(st);
    g.attack(st, foe.id, mine.id);
    const events = g.drainEvents(st);
    st.current = 0;
    window.__game.setReplay(before, events);
    const btn = document.getElementById('replay');
    const info = window.__game.replayInfo();
    btn.click();
    await new Promise((r) => setTimeout(r, 120));
    const during = { busy: window.__game.isBusy(), label: document.getElementById('replay').textContent, info: window.__game.replayInfo() };
    return { has: !!btn, info, during, mineId: mine.id, units: st.units.length };
  });
  if (!replay.has || !replay.info || replay.info.seen < 1 || !replay.during.busy || !replay.during.info.replaying || !replay.during.label.includes('Skip')) {
    throw new Error(`replay: ${JSON.stringify(replay)}`);
  }
  await page.screenshot({ path: 'artifacts/screenshot-replay.png' });
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 15000 });
  const replayed = await page.evaluate((id) => ({ alive: !!window.__game.getState().units.find((u) => u.id === id),
    units: window.__game.getState().units.length, label: document.getElementById('replay').textContent,
    still: window.__game.replayInfo() }), replay.mineId);
  if (replayed.alive || replayed.units !== replay.units || !replayed.label.includes('Replay') || !replayed.still || replayed.still.replaying) {
    throw new Error(`replay: the state changed or the button didn't come back ${JSON.stringify(replayed)}`);
  }
  // the chronicle entry of the attack points at the tile where the warrior fell
  const pinged = await page.evaluate(() => {
    const li = [...document.querySelectorAll('#log li.placed')].find((x) => x.textContent.includes('destroyed'));
    if (!li) return null;
    li.click();
    const st = window.__game.getState();
    return { ping: window.__game.ping(), text: li.textContent, hiddenPlaced: document.querySelectorAll('#log li.hidden-act[data-q]').length,
      tile: { q: Number(li.dataset.q), r: Number(li.dataset.r) }, last: st.log.find((e) => e.msg.includes('destroyed')) };
  });
  if (!pinged || !pinged.ping || pinged.ping.q !== pinged.tile.q || pinged.ping.r !== pinged.tile.r || pinged.hiddenPlaced
    || pinged.last.q !== pinged.tile.q || pinged.last.r !== pinged.tile.r) {
    throw new Error(`chronicle place: ${JSON.stringify(pinged)}`);
  }
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'artifacts/screenshot-ping.png' });
  // V replays too; ending the turn drops the replay
  await page.keyboard.press('v');
  if (!(await page.evaluate(() => window.__game.isBusy()))) throw new Error('replay: V did not start the replay');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 15000 });
  await page.evaluate(() => window.__game.setAnimSpeed(1));
  // ending the turn clears the banner and the marks
  const cleared = await page.evaluate(() => { window.__game.endTurn(); return window.__game.lossMarks().length; });
  if (cleared) throw new Error('turn report: loss marks not cleared at end of turn');
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 15000 });

  // last-seen marker: an enemy horseman steps out of sight, a faded "?" marker stays on the tile it entered
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => { window.__game.newGame(777, { fog: true }); });
  const ghost = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const hx = await import('./src/hex.js');
    const rnd = await import('./src/render.js');
    const st = window.__game.getState();
    const seen = g.visibleTiles(st, 0);
    const foe = st.units.find((u) => u.owner === 1);
    const free = (t) => t && g.isPassable(st, t.q, t.r) && !g.unitAt(st, t.q, t.r) && !g.cityAt(st, t.q, t.r)
      && g.tileAt(st, t.q, t.r).terrain === 'plains';
    let from = null; let to = null;
    for (const t of Object.values(st.tiles)) {
      if (!seen.has(hx.key(t.q, t.r)) || !free(t)) continue;
      const n = hx.neighbors(t.q, t.r).map((p) => g.tileAt(st, p.q, p.r)).find((x) => free(x) && !seen.has(hx.key(x.q, x.r)) && !(x.rivers && x.rivers.length));
      if (n && !(t.rivers && t.rivers.length)) { from = t; to = n; break; }
    }
    if (!from) return { error: 'no edge of sight found' };
    foe.type = 'horseman'; foe.q = from.q; foe.r = from.r; foe.movesLeft = 4; foe.hasAttacked = false; foe.hp = 7;
    window.__game.updateSightings();
    st.current = 1;
    const ok = g.moveUnit(st, foe.id, to.q, to.r);
    const events = g.drainEvents(st);
    st.current = 0;
    window.__game.updateSightings(events);
    const marks = window.__game.ghosts();
    const c = rnd.tileCenter(to.q, to.r);
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    return { ok, marks, to: { q: to.q, r: to.r }, x: rect.left + c.x * k, y: rect.top + c.y * k };
  });
  if (ghost.error || !ghost.ok || ghost.marks.length !== 1 || ghost.marks[0].q !== ghost.to.q || ghost.marks[0].r !== ghost.to.r) {
    throw new Error(`last seen: ${JSON.stringify(ghost)}`);
  }
  await page.mouse.move(ghost.x, ghost.y);
  const ghostTip = await page.textContent('#tooltip');
  const ghostInfo = await page.textContent('#info');
  if (!ghostTip.includes('Horseman – seen heading here') || !ghostInfo.includes('HP 7/10')) {
    throw new Error(`last seen: tooltip/panel missing (${ghostTip} | ${ghostInfo})`);
  }
  await page.screenshot({ path: 'artifacts/screenshot-lastseen.png' });

  // city memory: a neutral town seen once and then taken by the AI in the fog still shows as neutral, "last seen"
  const memo = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const rnd = await import('./src/render.js');
    window.__game.newGame(4242, { fog: true, happenings: false });
    const st = window.__game.getState();
    const scout = st.units.find((u) => u.owner === 0 && u.type === 'archer');
    const home = { q: scout.q, r: scout.r };
    const cap = st.cities.find((c) => c.owner === 0);
    const town = st.cities.filter((c) => c.owner === null)
      .sort((a, b) => (Math.abs(a.q - cap.q) + Math.abs(a.r - cap.r)) - (Math.abs(b.q - cap.q) + Math.abs(b.r - cap.r)))
      .find((c) => !g.visibleTiles(st, 0).has(`${c.q},${c.r}`));
    if (!town) return { error: 'no neutral town out of sight' };
    const spot = Object.values(st.tiles).find((t) => g.isPassable(st, t.q, t.r) && !g.unitAt(st, t.q, t.r) && !g.cityAt(st, t.q, t.r)
      && Math.max(Math.abs(t.q - town.q), Math.abs(t.r - town.r), Math.abs(t.q + t.r - town.q - town.r)) === 1);
    Object.assign(scout, { q: spot.q, r: spot.r });
    g.updateExplored(st, 0);
    Object.assign(scout, home);
    town.owner = 1;
    town.buildings = ['walls'];
    g.spawnUnit(st, 'warrior', 1, town.q, town.r);
    st.turn += 2;
    window.__game.refresh();
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    window.scrollBy(0, rect.top + rnd.tileCenter(town.q, town.r).y * k - 300);
    return { name: town.name };
  });
  if (memo.error) throw new Error(`city memory: ${memo.error}`);
  const memoPt = await page.evaluate(async (name) => {
    const rnd = await import('./src/render.js');
    const st = window.__game.getState();
    const town = st.cities.find((c) => c.name === name);
    const c = rnd.tileCenter(town.q, town.r);
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    return { x: rect.left + c.x * k, y: rect.top + c.y * k };
  }, memo.name);
  await page.mouse.move(memoPt.x, memoPt.y);
  const memoTip = await page.textContent('#tooltip');
  const memoInfo = await page.textContent('#info');
  if (!memoInfo.includes('🕰 Out of sight – last seen 2 turns ago')) throw new Error(`city memory: panel (${memoInfo})`);
  if (!memoTip.includes(`${memo.name} (neutral)`) || !memoTip.includes('🕰 last seen 2 turns ago with nobody inside') || memoTip.includes('Walls')) {
    throw new Error(`city memory: tooltip gives the fog away or misses the memory (${memoTip})`);
  }
  await page.screenshot({ path: 'artifacts/screenshot-memory.png' });

  // army panel: lists own units (ready first), the summary counts them, a click selects the unit
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(async () => {
    const g = await import('./src/game.js');
    window.__game.newGame(54321);
    const st = window.__game.getState();
    const cap = st.cities.find((c) => c.owner === 0 && c.capital);
    const extra = g.spawnUnit(st, 'archer', 0, cap.q, cap.r);
    extra.hp = 5; extra.xp = 4; extra.movesLeft = 0; extra.hasAttacked = true; // a wounded veteran that is done
    const first = st.units.find((u) => u.owner === 0 && u.id !== extra.id);
    first.fortified = true;
    window.__game.refresh();
  });
  await page.click('#army-panel summary');
  await page.waitForSelector('#army .army-row');
  const army = await page.evaluate(() => {
    const st = window.__game.getState();
    const rows = [...document.querySelectorAll('#army .army-row')];
    return { own: st.units.filter((u) => u.owner === 0).length, rows: rows.length,
      statuses: rows.map((b) => b.querySelector('.st').textContent), ids: rows.map((b) => Number(b.dataset.army)),
      count: document.getElementById('army-count').textContent, text: document.getElementById('army').textContent };
  });
  if (army.rows !== army.own || army.statuses[0] !== 'ready' || army.statuses[army.rows - 1] !== 'done'
    || !army.statuses.includes('fortified') || !/\d+ units · \d+ ready/.test(army.count) || !army.text.includes('Archer ★')
    || !army.text.includes('5/8')) {
    throw new Error(`army panel: ${JSON.stringify(army)}`);
  }
  await page.click(`#army [data-army="${army.ids[1]}"]`);
  const armySel = await page.evaluate(() => ({ id: window.__game.selectedId(),
    sel: document.querySelector('#army .army-row.sel')?.dataset.army, info: document.getElementById('info').textContent }));
  if (armySel.id !== army.ids[1] || Number(armySel.sel) !== army.ids[1]) throw new Error(`army panel: click did not select ${JSON.stringify(armySel)}`);
  await page.screenshot({ path: 'artifacts/screenshot-army.png' });
  // phone: the zoomed map scrolls to the unit picked in the list, and nothing scrolls sideways
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => { window.__game.newGame(4242, { size: 'large', fog: false }); });
  if (!(await page.evaluate(() => document.querySelector('.board-wrap').classList.contains('zoomed')))) await page.click('#zoom');
  const far = await page.evaluate(() => {
    const st = window.__game.getState();
    const id = st.units.filter((u) => u.owner === 0)[0].id;
    // scroll the frame to the corner farthest from the unit, so selecting it has to scroll back
    const u = st.units.find((x) => x.id === id);
    const wrap = document.querySelector('.board-wrap');
    wrap.scrollTo(u.q < st.cols / 2 ? wrap.scrollWidth : 0, u.r < st.rows / 2 ? wrap.scrollHeight : 0);
    return id;
  });
  await page.evaluate(() => document.getElementById('army-panel').scrollIntoView());
  await page.click(`#army [data-army="${far}"]`);
  const armyPhone = await page.evaluate(async (id) => {
    const rnd = await import('./src/render.js');
    const st = window.__game.getState();
    const u = st.units.find((x) => x.id === id);
    const wrap = document.querySelector('.board-wrap');
    const canvas = document.getElementById('board');
    const c = rnd.tileCenter(u.q, u.r);
    const k = canvas.clientWidth / rnd.canvasSize(st).w;
    const x = c.x * k - wrap.scrollLeft; const y = c.y * k - wrap.scrollTop; // unit position inside the frame
    return { sel: window.__game.selectedId(), zoomed: wrap.classList.contains('zoomed'), x, y, w: wrap.clientWidth, h: wrap.clientHeight,
      wide: document.documentElement.scrollWidth > window.innerWidth + 1 };
  }, far);
  if (armyPhone.sel !== far || armyPhone.wide || !armyPhone.zoomed || armyPhone.x < 0 || armyPhone.x > armyPhone.w
    || armyPhone.y < 0 || armyPhone.y > armyPhone.h) throw new Error(`army panel on phone: ${JSON.stringify(armyPhone)}`);
  await page.evaluate(() => document.getElementById('army-panel').scrollIntoView());
  await page.screenshot({ path: 'artifacts/screenshot-army-mobile.png' });
  // cities panel: Cities in the header opens it – own capital first, the others with how to get there; a click on
  // the farthest city selects it, the zoomed map scrolls to it and a ring pulses there; no sideways scroll
  await page.click('#army-panel summary');
  await page.click('#cities-open');
  await page.waitForSelector('#city-list .city-row');
  const towns = await page.evaluate(() => {
    const st = window.__game.getState();
    const rows = [...document.querySelectorAll('#city-list .city-row')];
    return { total: st.cities.length, rows: rows.length, ids: rows.map((b) => Number(b.dataset.cityRow)),
      first: rows[0].className + ' ' + rows[0].textContent, text: document.getElementById('city-list').textContent,
      count: document.getElementById('cities-count').textContent, open: document.getElementById('cities-panel').open };
  });
  if (!towns.open || towns.rows !== towns.total || !towns.first.includes('mine') || !towns.first.includes('★')
    || !towns.text.includes('AI capital') || !/gets there (this turn|next turn|in \d+ turns)/.test(towns.text)
    || !/1 yours · 1 enemy · \d+ neutral/.test(towns.count)) {
    throw new Error(`cities panel: ${JSON.stringify(towns)}`);
  }
  const lastTown = towns.ids[towns.ids.length - 1];
  await page.click(`#city-list [data-city-row="${lastTown}"]`);
  const townSel = await page.evaluate(async (id) => {
    const rnd = await import('./src/render.js');
    const st = window.__game.getState();
    const c = st.cities.find((x) => x.id === id);
    const wrap = document.querySelector('.board-wrap');
    const canvas = document.getElementById('board');
    const p = rnd.tileCenter(c.q, c.r);
    const k = canvas.clientWidth / rnd.canvasSize(st).w;
    return { sel: window.__game.selectedCityId(), ping: window.__game.ping(), q: c.q, r: c.r,
      x: p.x * k - wrap.scrollLeft, y: p.y * k - wrap.scrollTop, w: wrap.clientWidth, h: wrap.clientHeight,
      row: document.querySelector('#city-list .city-row.sel')?.dataset.cityRow,
      wide: document.documentElement.scrollWidth > window.innerWidth + 1 };
  }, lastTown);
  if (townSel.sel !== lastTown || Number(townSel.row) !== lastTown || !townSel.ping || townSel.ping.q !== townSel.q
    || townSel.ping.r !== townSel.r || townSel.wide || townSel.x < 0 || townSel.x > townSel.w || townSel.y < 0 || townSel.y > townSel.h) {
    throw new Error(`cities panel: click did not show the city ${JSON.stringify(townSel)}`);
  }
  await page.evaluate(() => document.getElementById('cities-panel').scrollIntoView());
  await page.screenshot({ path: 'artifacts/screenshot-cities.png' });
  await page.click('#cities-open'); // closes it again
  // map key: hidden until the 🗺 header button brings it up; it lists the kinds of signs on the known map with a
  // drawn sample each; ⌖ shows the nearest place of a kind (to the selected city) with a pulsing ring, a second
  // press the next one; no sideways scroll; , puts it away again
  if (!(await page.evaluate(() => document.getElementById('key-panel').hidden))) throw new Error('map key: shown before asked for');
  await page.click('#key-open');
  await page.waitForSelector('#map-key .key-row');
  const mapKeyUi = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const st = window.__game.getState();
    const c = st.cities.find((x) => x.id === window.__game.selectedCityId());
    const rows = g.mapKey(st, 0, { q: c.q, r: c.r });
    const lis = [...document.querySelectorAll('#map-key .key-row')];
    const drawn = lis.map((li) => {
      const cv = li.querySelector('canvas');
      const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
      let n = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
      return n > cv.width * cv.height * 0.3;
    });
    return { ids: lis.map((li) => li.dataset.keyId), want: rows.map((r) => r.id), drawn: drawn.every(Boolean),
      count: document.getElementById('key-count').textContent, text: document.getElementById('map-key').textContent,
      pressed: document.getElementById('key-open').getAttribute('aria-pressed') };
  });
  if (mapKeyUi.ids.join() !== mapKeyUi.want.join() || !mapKeyUi.drawn || !mapKeyUi.ids.includes('plains') || mapKeyUi.pressed !== 'true'
    || !mapKeyUi.count.endsWith('kinds on your map') || !mapKeyUi.text.includes('costs 1 move to enter')) {
    throw new Error(`map key: ${JSON.stringify(mapKeyUi)}`);
  }
  const keyPick = mapKeyUi.want.find((id) => id !== 'plains') || 'plains';
  const keyShown = [];
  for (let i = 0; i < 2; i++) {
    await page.click(`#map-key [data-key-go="${keyPick}"]`);
    keyShown.push(await page.evaluate(async (id) => {
      const g = await import('./src/game.js');
      const st = window.__game.getState();
      const c = st.cities.find((x) => x.id === window.__game.selectedCityId());
      const row = g.mapKey(st, 0, { q: c.q, r: c.r }).find((r) => r.id === id);
      return { ping: window.__game.ping(), spots: row.spots.slice(0, 2), count: row.count,
        label: document.querySelector(`#map-key [data-key-go="${id}"]`).textContent.trim(),
        wide: document.documentElement.scrollWidth > window.innerWidth + 1 };
    }, keyPick));
  }
  for (const [i, k] of keyShown.entries()) {
    const want = k.spots[Math.min(i, k.count - 1)];
    const at = k.count > 1 ? i + 1 : 1;
    if (!k.ping || k.ping.q !== want.q || k.ping.r !== want.r || k.label !== `⌖ ${at}/${k.count}` || k.wide) {
      throw new Error(`map key ⌖ press ${i + 1}: ${JSON.stringify(k)}`);
    }
  }
  await page.evaluate(() => document.getElementById('key-panel').scrollIntoView());
  await page.screenshot({ path: 'artifacts/screenshot-mapkey.png' });
  await page.keyboard.press(','); // the shortcut puts it away again
  if (!(await page.evaluate(() => document.getElementById('key-panel').hidden))) throw new Error('map key: , did not put the panel away');
  // enemy panel: the header counts the known enemy units even closed; opened, it lists them with the mix and the
  // power comparison; a click on a unit in sight selects it and pings its tile; no sideways scroll
  const intel = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const st = window.__game.getState();
    return { count: document.getElementById('intel-count').textContent, want: g.intelText(g.enemyIntel(st, 0)),
      known: g.enemyIntel(st, 0).rows.length };
  });
  if (intel.count !== intel.want || !intel.known) throw new Error(`enemy panel header: ${JSON.stringify(intel)}`);
  await page.click('#intel-panel summary');
  await page.waitForSelector('#intel .intel-row');
  const intelUi = await page.evaluate(() => ({
    rows: document.querySelectorAll('#intel .intel-row').length, sum: document.getElementById('intel-sum').textContent,
    first: Number(document.querySelector('#intel .intel-row:not(.fog)')?.dataset.intel),
  }));
  if (intelUi.rows !== intel.known || !/(stronger|even)/.test(intelUi.sum) || !intelUi.first) throw new Error(`enemy panel: ${JSON.stringify(intelUi)}`);
  await page.click(`#intel [data-intel="${intelUi.first}"]`);
  const intelSel = await page.evaluate(() => ({ sel: window.__game.selectedId(), ping: window.__game.ping(),
    row: document.querySelector('#intel .intel-row.sel')?.dataset.intel,
    wide: document.documentElement.scrollWidth > window.innerWidth + 1 }));
  if (intelSel.sel !== intelUi.first || Number(intelSel.row) !== intelUi.first || !intelSel.ping || intelSel.wide) {
    throw new Error(`enemy panel click: ${JSON.stringify(intelSel)}`);
  }
  await page.evaluate(() => document.getElementById('intel-panel').scrollIntoView());
  await page.screenshot({ path: 'artifacts/screenshot-intel.png' });
  await page.click('#intel-panel summary'); // closes it again
  await page.click('#army-panel summary');
  await page.click('#zoom');
  await page.keyboard.press('Escape'); // the next sections start without a selection
  await page.click('#army-panel summary');

  // advisor: an unguarded capital with an enemy close by is the first hint; clicking it selects the city;
  // collapsing the panel is remembered
  await page.setViewportSize({ width: 1280, height: 800 });
  const adv = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const hex = await import('./src/hex.js');
    window.__game.newGame(54321);
    const st = window.__game.getState();
    const cap = st.cities.find((c) => c.owner === 0 && c.capital);
    const taken = (t) => st.units.some((u) => u.q === t.q && u.r === t.r) || st.cities.some((c) => c.q === t.q && c.r === t.r);
    const spots = Object.values(st.tiles).filter((t) => g.isPassable(st, t.q, t.r) && !taken(t));
    for (const u of st.units.filter((x) => x.owner === 0 && x.q === cap.q && x.r === cap.r)) {
      const t = spots.find((x) => hex.distance(x, cap) === 1 && !taken(x));
      u.q = t.q; u.r = t.r;
    }
    const e = spots.find((x) => hex.distance(x, cap) === 2 && !taken(x));
    g.spawnUnit(st, 'horseman', 1, e.q, e.r);
    st.gold[0] = 30;
    // the own units count as having attacked, so a focus-fire hint on the horseman (tested later) doesn't push the
    // recruit hint out of the three shown; restored right after the panel is read
    const fresh = st.units.filter((u) => u.owner === 0 && !u.hasAttacked);
    fresh.forEach((u) => { u.hasAttacked = true; });
    window.__game.refresh();
    const rows = [...document.querySelectorAll('#advisor .tip-row')];
    const out = { name: cap.name, open: document.getElementById('advisor-panel').open, texts: rows.map((b) => b.textContent),
      first: rows[0]?.className, count: document.getElementById('advisor-count').textContent };
    fresh.forEach((u) => { u.hasAttacked = false; });
    window.__game.refresh();
    return out;
  });
  if (!adv.open || !/^tip-row undefended/.test(adv.first) || !adv.texts[0].includes(`${adv.name} is unguarded – an enemy Horseman is 2 tiles away.`)
    || !adv.texts.some((t) => / recruit an? [A-Z][a-z]+ in .+ \(.+\)\./.test(t)) || adv.texts.length > 3 || !/^[1-3] hints?$/.test(adv.count)) {
    throw new Error(`advisor: ${JSON.stringify(adv)}`);
  }
  await page.click('#advisor .tip-row.undefended');
  const advInfo = await page.textContent('#info');
  if (!advInfo.includes(adv.name)) throw new Error(`advisor: click did not select the city (${advInfo.slice(0, 120)})`);
  const sug = await page.evaluate(() => ({ btn: [...document.querySelectorAll('#info .buy button.suggested:not([data-build])')].map((b) => b.dataset.buy),
    text: document.querySelector('#info .suggest')?.textContent || '' }));
  if (sug.btn.length !== 1 || !sug.text.startsWith('★ Suggested: ') || !adv.texts.some((t) => t.includes(sug.text.slice(13).split(' – ')[0]))) {
    throw new Error(`recruit suggestion: ${JSON.stringify(sug)}`);
  }
  await page.screenshot({ path: 'artifacts/screenshot-advisor.png' });
  await page.click('#advisor-panel summary');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('game123-prefs') || '{}').advisor === false);
  if (await page.evaluate(() => document.querySelectorAll('#advisor li').length)) throw new Error('advisor: a closed panel keeps rows');
  await page.click('#advisor-panel summary');
  await page.waitForSelector('#advisor .tip-row');
  await page.keyboard.press('Escape');

  // ancient ruins: drawn on the map, described in the panel, a unit stepping on one loots it
  await page.setViewportSize({ width: 1280, height: 800 });
  const ruin = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const hx = await import('./src/hex.js');
    const rnd = await import('./src/render.js');
    window.__game.newGame(321, { fog: false, happenings: false });
    const st = window.__game.getState();
    const u = st.units.find((x) => x.owner === 0);
    let target = null; let from = null;
    for (const t of Object.values(st.tiles).filter((x) => x.ruin && x.q + x.r * 0.5 < st.cols / 2)) {
      from = hx.neighbors(t.q, t.r).map((p) => g.tileAt(st, p.q, p.r))
        .find((n) => n && g.isFree(st, n.q, n.r) && !g.cityAt(st, n.q, n.r) && g.stepCost(st, n, t) <= 2);
      if (from) { target = t; break; }
    }
    if (!target) return { error: 'no ruin with a free neighbour' };
    u.q = from.q; u.r = from.r; u.movesLeft = 2; u.hasAttacked = false; delete u.fortified;
    window.__game.refresh();
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const pt = (p) => { const c = rnd.tileCenter(p.q, p.r); return { x: rect.left + c.x * k, y: rect.top + c.y * k }; };
    return { q: target.q, r: target.r, at: pt(target), unit: pt(u), gold: st.gold[0] };
  });
  if (ruin.error) throw new Error(`ruins: ${ruin.error}`);
  await page.mouse.move(ruin.at.x, ruin.at.y);
  const ruinInfo = await page.textContent('#info');
  if (!ruinInfo.includes('Ancient ruins')) throw new Error(`ruins: panel does not describe the ruin (${ruinInfo})`);
  await page.screenshot({ path: 'artifacts/screenshot-ruins.png' });
  await page.mouse.click(ruin.unit.x, ruin.unit.y);
  await page.mouse.click(ruin.at.x, ruin.at.y);
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 5000 });
  const looted = await page.evaluate(({ q, r }) => {
    const st = window.__game.getState();
    const t = Object.values(st.tiles).find((x) => x.q === q && x.r === r);
    return { ruin: !!t.ruin, gone: t.ruinGone, log: document.getElementById('log').textContent, info: document.getElementById('info').textContent };
  }, ruin);
  if (looted.ruin || !looted.gone || !looted.log.includes('explored ancient ruins')) throw new Error(`ruins: not looted ${JSON.stringify(looted)}`);
  await page.keyboard.press('Escape'); // the next sections start without a selection

  // unrest: a player unit walks into an AI city; the city panel shows the unrest and the roof flame is drawn
  const riot = await page.evaluate(async () => {
    const hex = await import('./src/hex.js');
    const rnd = await import('./src/render.js');
    const g = await import('./src/game.js');
    window.__game.newGame(321, { fog: false, happenings: false });
    const st = window.__game.getState();
    const city = st.cities.find((c) => !c.capital);
    city.owner = 1;
    const u = st.units.find((x) => x.owner === 0);
    const from = Object.values(st.tiles).find((t) => hex.distance(t, city) === 1 && g.isPassable(st, t.q, t.r)
      && !st.units.some((x) => x.q === t.q && x.r === t.r) && !st.cities.some((c) => c.q === t.q && c.r === t.r));
    if (!from) return { error: 'no free tile next to the city' };
    u.q = from.q; u.r = from.r; u.movesLeft = 2; u.hasAttacked = false; delete u.fortified;
    window.__game.refresh();
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const pt = (p) => { const c = rnd.tileCenter(p.q, p.r); return { x: rect.left + c.x * k, y: rect.top + c.y * k }; };
    return { id: city.id, name: city.name, at: pt(city), unit: pt(u) };
  });
  if (riot.error) throw new Error(`unrest: ${riot.error}`);
  await page.mouse.click(riot.unit.x, riot.unit.y);
  await page.mouse.click(riot.at.x, riot.at.y);
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 5000 });
  await page.mouse.move(riot.unit.x, riot.unit.y);
  await page.mouse.move(riot.at.x, riot.at.y);
  const riotInfo = await page.evaluate((id) => ({ unrest: window.__game.getState().cities.find((c) => c.id === id).unrest,
    line: document.querySelector('#info .unrest')?.textContent || '', tip: document.getElementById('tooltip').textContent }), riot.id);
  if (riotInfo.unrest !== 4 || !riotInfo.line.startsWith('✊ Unrest: no income, no growth · calms in 2 turns (the garrison keeps order)')
    || !riotInfo.tip.includes('Unrest: no income')) {
    throw new Error(`unrest: ${JSON.stringify(riotInfo)}`);
  }
  await page.screenshot({ path: 'artifacts/screenshot-unrest.png' });
  await page.keyboard.press('Escape');

  // encirclement: three AI warriors around a city of the player close it; panel, tooltip and advisor tell, chains on the map
  const ringed = await page.evaluate(async () => {
    const hex = await import('./src/hex.js');
    const rnd = await import('./src/render.js');
    window.__game.newGame(321, { fog: false, happenings: false });
    const st = window.__game.getState();
    const city = st.cities.find((c) => !c.capital && hex.neighbors(c.q, c.r).every((n) => st.tiles[hex.key(n.q, n.r)]
      && !st.cities.some((x) => x.q === n.q && x.r === n.r)));
    if (!city) return { error: 'no city with a full ring of tiles' };
    city.owner = 0; city.size = 2;
    const ring = hex.neighbors(city.q, city.r);
    for (const n of ring) st.tiles[hex.key(n.q, n.r)].terrain = 'plains';
    st.units = st.units.filter((u) => hex.distance(u, city) > 1);
    const g = await import('./src/game.js');
    for (const i of [0, 2, 4]) g.spawnUnit(st, 'warrior', 1, ring[i].q, ring[i].r);
    g.drainEvents(st);
    window.__game.refresh();
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const c = rnd.tileCenter(city.q, city.r);
    return { id: city.id, name: city.name, at: { x: rect.left + c.x * k, y: rect.top + c.y * k } };
  });
  if (ringed.error) throw new Error(`encirclement: ${ringed.error}`);
  await page.mouse.click(ringed.at.x, ringed.at.y);
  await page.mouse.move(ringed.at.x + 40, ringed.at.y + 40);
  await page.mouse.move(ringed.at.x, ringed.at.y);
  const ringInfo = await page.evaluate(() => ({
    line: document.querySelector('#info .siege')?.textContent || '',
    tip: document.getElementById('tooltip').textContent,
    advisor: document.getElementById('advisor')?.textContent || '',
  }));
  if (!ringInfo.line.startsWith('⛓ Encircled: no income, the garrison can\'t heal · starves in 3 turns')
    || !ringInfo.tip.includes('⛓ Encircled') || !ringInfo.advisor.includes(`${ringed.name} is encircled`)) {
    throw new Error(`encirclement: ${JSON.stringify(ringInfo)}`);
  }
  await page.screenshot({ path: 'artifacts/screenshot-siege.png' });
  await page.keyboard.press('Escape');

  // sortie: a garrison in the encircled city sees the bonus in the attack preview and the city panel names it
  const sortie = await page.evaluate(async (id) => {
    const rnd = await import('./src/render.js');
    const g = await import('./src/game.js');
    const st = window.__game.getState();
    const city = st.cities.find((c) => c.id === id);
    const me = g.spawnUnit(st, 'warrior', 0, city.q, city.r);
    me.movesLeft = 1; me.hasAttacked = false;
    g.drainEvents(st);
    window.__game.refresh();
    const foe = g.encirclers(st, city)[0];
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const at = (p) => { const c = rnd.tileCenter(p.q, p.r); return { x: rect.left + c.x * k, y: rect.top + c.y * k }; };
    return { me: at(me), foe: at(foe) };
  }, ringed.id);
  await page.mouse.click(sortie.me.x, sortie.me.y);
  await page.mouse.move(sortie.foe.x + 1, sortie.foe.y + 1);
  const sortieTip = await page.textContent('#tooltip');
  if (!sortieTip.includes('sortie +25 %')) throw new Error(`sortie: tooltip does not show the bonus (${sortieTip})`);
  await page.screenshot({ path: 'artifacts/screenshot-sortie.png' });
  await page.keyboard.press('Escape');

  // siege planner: two player units at the gates of a garrisoned AI city; selecting it marks the closing tiles
  const gates = await page.evaluate(async () => {
    const hex = await import('./src/hex.js');
    const rnd = await import('./src/render.js');
    const g = await import('./src/game.js');
    window.__game.newGame(321, { fog: false, happenings: false });
    const st = window.__game.getState();
    const city = st.cities.find((c) => !c.capital && hex.neighbors(c.q, c.r).every((n) => st.tiles[hex.key(n.q, n.r)]
      && !st.cities.some((x) => x.q === n.q && x.r === n.r)));
    city.owner = 1;
    const ring = hex.neighbors(city.q, city.r);
    for (const n of ring) st.tiles[hex.key(n.q, n.r)].terrain = 'plains';
    st.units = st.units.filter((u) => hex.distance(u, city) > 1);
    g.spawnUnit(st, 'spearman', 1, city.q, city.r);
    for (const i of [0, 1]) g.spawnUnit(st, 'warrior', 0, ring[i].q, ring[i].r);
    g.drainEvents(st);
    window.__game.refresh();
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const c = rnd.tileCenter(city.q, city.r);
    return { at: { x: rect.left + c.x * k, y: rect.top + c.y * k } };
  });
  await page.mouse.click(gates.at.x, gates.at.y);
  const planLine = await page.evaluate(() => document.querySelector('#info .siege-plan')?.textContent || '');
  if (planLine !== '⛓ Siege: 2 units of yours at the gates – one more on a marked tile closes the ring') {
    throw new Error(`siege planner: ${JSON.stringify(planLine)}`);
  }
  await page.mouse.move(5, 5); // no stale tooltip over the marks
  await page.screenshot({ path: 'artifacts/screenshot-siege-plan.png' });
  await page.keyboard.press('Escape');

  // breach: a catapult of the player strikes the garrison of a walled AI city; the preview says it, the walls open
  const wall = await page.evaluate(async () => {
    const hex = await import('./src/hex.js');
    const rnd = await import('./src/render.js');
    const g = await import('./src/game.js');
    window.__game.newGame(321, { fog: false, happenings: false });
    const st = window.__game.getState();
    const city = st.cities.find((c) => !c.capital && hex.neighbors(c.q, c.r).every((n) => st.tiles[hex.key(n.q, n.r)]
      && !st.cities.some((x) => x.q === n.q && x.r === n.r)));
    city.owner = 1; city.buildings = ['walls'];
    const n0 = hex.neighbors(city.q, city.r)[0];
    const far = { q: 2 * n0.q - city.q, r: 2 * n0.r - city.r };
    if (!st.tiles[hex.key(far.q, far.r)] || st.cities.some((x) => x.q === far.q && x.r === far.r)) return { error: 'no tile for the catapult' };
    for (const t of [n0, far]) st.tiles[hex.key(t.q, t.r)].terrain = 'plains';
    st.units = st.units.filter((u) => hex.distance(u, city) > 2);
    const gar = g.spawnUnit(st, 'spearman', 1, city.q, city.r);
    const cat = g.spawnUnit(st, 'catapult', 0, far.q, far.r);
    cat.movesLeft = 1; cat.hasAttacked = false;
    g.drainEvents(st);
    window.__game.refresh();
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const at = (p) => { const c = rnd.tileCenter(p.q, p.r); return { x: rect.left + c.x * k, y: rect.top + c.y * k }; };
    return { id: city.id, cat: at(cat), city: at(gar) };
  });
  if (wall.error) throw new Error(`breach: ${wall.error}`);
  await page.mouse.click(wall.cat.x, wall.cat.y);
  await page.mouse.move(wall.city.x + 1, wall.city.y + 1);
  const wallTip = await page.textContent('#tooltip');
  if (!wallTip.includes('🧱 breaches the walls for 3 turns')) throw new Error(`breach: tooltip does not say it (${wallTip})`);
  await page.mouse.click(wall.city.x, wall.city.y);
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 5000 });
  await page.keyboard.press('Escape');
  await page.mouse.click(wall.city.x, wall.city.y);
  await page.mouse.move(wall.city.x + 40, wall.city.y + 40);
  await page.mouse.move(wall.city.x, wall.city.y);
  const wallInfo = await page.evaluate((id) => ({ breach: window.__game.getState().cities.find((c) => c.id === id).breach,
    line: document.querySelector('#info .breach')?.textContent || '', tip: document.getElementById('tooltip').textContent }), wall.id);
  if (wallInfo.breach !== 3 || !wallInfo.line.startsWith('🧱 Walls breached: no wall defense, no volley · mended in 3 turns')
    || !wallInfo.tip.includes('🧱 Walls breached')) {
    throw new Error(`breach: ${JSON.stringify(wallInfo)}`);
  }
  await page.screenshot({ path: 'artifacts/screenshot-breach.png' });
  await page.keyboard.press('Escape');
  // masons: the same city as the player's own – the city panel offers to mend the walls at once for gold
  await page.evaluate((id) => {
    const st = window.__game.getState();
    const city = st.cities.find((c) => c.id === id);
    city.owner = 0;
    st.units = st.units.filter((u) => u.q !== city.q || u.r !== city.r);
    st.gold[0] = 30;
    window.__game.refresh();
  }, wall.id);
  await page.mouse.click(wall.city.x, wall.city.y);
  await page.waitForSelector('#info button[data-repair-walls]');
  const masonBtn = await page.textContent('#info button[data-repair-walls]');
  if (!masonBtn.includes('🔨 Mend the walls now') || !masonBtn.includes('12 gold')) throw new Error(`masons: button "${masonBtn}"`);
  await page.screenshot({ path: 'artifacts/screenshot-masons.png' });
  await page.click('#info button[data-repair-walls]');
  const mended = await page.evaluate((id) => { const st = window.__game.getState(); const c = st.cities.find((x) => x.id === id);
    return { breach: c.breach, gold: st.gold[0], btn: !!document.querySelector('#info button[data-repair-walls]'), line: !!document.querySelector('#info .breach') }; }, wall.id);
  if (mended.breach !== undefined || mended.gold !== 18 || mended.btn || mended.line) throw new Error(`masons: ${JSON.stringify(mended)}`);
  await page.keyboard.press('Escape');

  // pillage: a unit on the AI's gold mine plunders it with the panel button, another one on its horses with P
  const raid = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const rnd = await import('./src/render.js');
    window.__game.newGame(321, { fog: false, happenings: false });
    const st = window.__game.getState();
    const cap = st.cities.find((c) => c.capital && c.owner === 1);
    const res = g.cityResources(st, cap);
    const mine = res.find((t) => t.resource === 'gold');
    const horses = res.find((t) => t.resource === 'horses');
    if (!mine || !horses) return { error: 'AI capital lacks a resource' };
    const mineUnits = st.units.filter((x) => x.owner === 0);
    const [a, b] = mineUnits;
    for (const [u, t] of [[a, mine], [b, horses]]) { u.q = t.q; u.r = t.r; u.movesLeft = 2; u.hasAttacked = false; delete u.fortified; }
    window.__game.refresh();
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const pt = (p) => { const c = rnd.tileCenter(p.q, p.r); return { x: rect.left + c.x * k, y: rect.top + c.y * k }; };
    return { a: a.id, b: b.id, mine: { q: mine.q, r: mine.r, ...pt(mine) }, horses: { q: horses.q, r: horses.r, ...pt(horses) }, gold: st.gold[0] };
  });
  if (raid.error) throw new Error(`pillage: ${raid.error}`);
  await page.mouse.click(raid.mine.x, raid.mine.y);
  if (!(await page.textContent('#info')).includes('Pillage (+6 gold)')) throw new Error('pillage: no button in the unit panel');
  await page.click('#info button[data-pillage]');
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 5000 });
  // the panel of the first raider may have scrolled the page – measure the horses tile again
  const horsesAt = await page.evaluate(async (h) => {
    const rnd = await import('./src/render.js');
    window.scrollTo(0, 0);
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(window.__game.getState()).w;
    const c = rnd.tileCenter(h.q, h.r);
    return { x: rect.left + c.x * k, y: rect.top + c.y * k };
  }, raid.horses);
  await page.mouse.click(horsesAt.x, horsesAt.y);
  await page.keyboard.press('p');
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 5000 });
  await page.keyboard.press('Escape');
  await page.mouse.move(raid.mine.x, raid.mine.y);
  const raided = await page.evaluate((r) => {
    const st = window.__game.getState();
    const t = (p) => st.tiles[`${p.q},${p.r}`];
    return { mine: t(r.mine).pillagedUntil, horses: t(r.horses).pillagedUntil, gold: st.gold[0],
      log: document.getElementById('log').textContent, info: document.getElementById('info').textContent };
  }, raid);
  if (!raided.mine || !raided.horses || raided.gold !== raid.gold + 12) throw new Error(`pillage: not pillaged ${JSON.stringify(raided)}`);
  if (!raided.log.includes('pillaged gold mine') || !raided.info.includes('Pillaged – out of use')) throw new Error(`pillage: texts ${JSON.stringify(raided)}`);
  await page.screenshot({ path: 'artifacts/screenshot-pillage.png' });
  await page.keyboard.press('Escape');

  // repair: the AI's raid burned the player's gold mine; a unit standing on it repairs it with the panel button
  const fix = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const rnd = await import('./src/render.js');
    const st = window.__game.getState();
    const cap = st.cities.find((c) => c.capital && c.owner === 0);
    const mine = g.cityResources(st, cap).find((t) => t.resource === 'gold' || t.resource === 'horses');
    if (!mine) return { error: 'player capital lacks a resource' };
    mine.pillagedUntil = st.turn + 3;
    const u = st.units.find((x) => x.owner === 0 && x.movesLeft > 0 && !x.hasAttacked)
      || st.units.find((x) => x.owner === 0);
    u.q = mine.q; u.r = mine.r; u.movesLeft = 2; u.hasAttacked = false; delete u.fortified;
    window.__game.refresh();
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const c = rnd.tileCenter(mine.q, mine.r);
    return { q: mine.q, r: mine.r, x: rect.left + c.x * k, y: rect.top + c.y * k, gold: st.gold[0] };
  });
  if (fix.error) throw new Error(`repair: ${fix.error}`);
  await page.mouse.click(fix.x, fix.y);
  if (!(await page.textContent('#info')).includes('Repair (3 gold)')) throw new Error('repair: no button in the unit panel');
  await page.screenshot({ path: 'artifacts/screenshot-repair.png' });
  await page.click('#info button[data-repair]');
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 5000 });
  const fixed = await page.evaluate((f) => {
    const st = window.__game.getState();
    return { until: st.tiles[`${f.q},${f.r}`].pillagedUntil, gold: st.gold[0], log: document.getElementById('log').textContent };
  }, fix);
  if (fixed.until !== undefined || fixed.gold !== fix.gold - 3 || !fixed.log.includes('repaired')) throw new Error(`repair: not repaired ${JSON.stringify(fixed)}`);
  await page.keyboard.press('Escape');

  // rally point: select the capital, set a flag with the panel button and a click on the map,
  // recruit with key 1 – the recruit has a move order and leaves the city at the start of the next turn
  await page.setViewportSize({ width: 1280, height: 800 });
  const rally = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const rnd = await import('./src/render.js');
    window.__game.newGame(31, { fog: false, happenings: false });
    const st = window.__game.getState();
    const cap = st.cities.find((c) => c.capital && c.owner === 0);
    st.units = st.units.filter((u) => u.owner !== 0 || (u.q !== cap.q || u.r !== cap.r));
    st.gold[0] = 100;
    const hexDist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
    const spot = Object.values(st.tiles).find((t) => hexDist(t, cap) === 3 && g.isFree(st, t.q, t.r)
      && !g.cityAt(st, t.q, t.r) && g.canRally(st, cap, t.q, t.r));
    if (!spot) return { error: 'no tile for the flag' };
    window.__game.refresh();
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const at = (p) => { const c = rnd.tileCenter(p.q, p.r); return { x: rect.left + c.x * k, y: rect.top + c.y * k }; };
    return { cap: { q: cap.q, r: cap.r, ...at(cap) }, spot: { q: spot.q, r: spot.r, ...at(spot) } };
  });
  if (rally.error) throw new Error(`rally: ${rally.error}`);
  await page.mouse.click(rally.cap.x, rally.cap.y);
  if (!(await page.textContent('#info')).includes('Set rally point')) throw new Error('rally: no button in the city panel');
  await page.click('#info button[data-rally]');
  if ((await page.evaluate(() => window.__game.rallyPicking())) === null) throw new Error('rally: picking did not start');
  // clicking the panel button may have scrolled the page (the side panel is long): scroll back, measure the flag tile again
  Object.assign(rally.spot, await page.evaluate(async (p) => {
    window.scrollTo(0, 0);
    const rnd = await import('./src/render.js');
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(window.__game.getState()).w;
    const c = rnd.tileCenter(p.q, p.r);
    return { x: rect.left + c.x * k, y: rect.top + c.y * k };
  }, rally.spot));
  await page.mouse.move(rally.spot.x, rally.spot.y);
  await page.mouse.click(rally.spot.x, rally.spot.y);
  const flagged = await page.evaluate((r) => {
    const st = window.__game.getState();
    const cap = st.cities.find((c) => c.q === r.cap.q && c.r === r.cap.r);
    return { rally: cap.rally, picking: window.__game.rallyPicking(), info: document.getElementById('info').textContent };
  }, rally);
  if (!flagged.rally || flagged.rally.q !== rally.spot.q || flagged.rally.r !== rally.spot.r || flagged.picking !== null) {
    throw new Error(`rally: flag not set ${JSON.stringify(flagged)}`);
  }
  if (!flagged.info.includes('New units march to the flag 3 tiles away')) throw new Error(`rally: panel text ${flagged.info}`);
  await page.keyboard.press('1');
  const recruit = await page.evaluate((r) => {
    const st = window.__game.getState();
    const u = st.units.find((x) => x.owner === 0 && x.q === r.cap.q && x.r === r.cap.r);
    return u ? { id: u.id, goto: u.goto } : null;
  }, rally);
  if (!recruit || !recruit.goto || recruit.goto.q !== rally.spot.q) throw new Error(`rally: recruit has no order ${JSON.stringify(recruit)}`);
  await page.screenshot({ path: 'artifacts/screenshot-rally.png' });
  await page.evaluate(() => window.__game.endTurn());
  await page.waitForFunction(() => !window.__game.isBusy() && window.__game.getState().current === 0, null, { timeout: 20000 });
  const recruitAt = await page.evaluate((id) => {
    const u = window.__game.getState().units.find((x) => x.id === id);
    return u && { q: u.q, r: u.r };
  }, recruit.id);
  if (!recruitAt || (recruitAt.q === rally.cap.q && recruitAt.r === rally.cap.r)) throw new Error(`rally: recruit did not set off ${JSON.stringify(recruitAt)}`);

  // swap places: a warrior with two own neighbours – S starts picking (blue rings), a click on one of
  // them swaps, Z undoes it
  await page.setViewportSize({ width: 1280, height: 800 });
  const swap = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const rnd = await import('./src/render.js');
    window.__game.newGame(31, { fog: false, happenings: false });
    const st = window.__game.getState();
    st.units = st.units.filter((u) => u.owner !== 0);
    const free = (t) => t && g.isFree(st, t.q, t.r) && !g.cityAt(st, t.q, t.r) && !t.ruin;
    const hexN = (t) => [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]].map(([dq, dr]) => st.tiles[`${t.q + dq},${t.r + dr}`]);
    const enemy = st.units.filter((u) => u.owner === 1);
    const far = (t) => enemy.every((e) => Math.max(Math.abs(e.q - t.q), Math.abs(e.r - t.r), Math.abs(e.q + e.r - t.q - t.r)) > 3);
    let mid = null;
    let ns = [];
    for (const t of Object.values(st.tiles)) {
      if (!free(t) || !far(t)) continue;
      ns = hexN(t).filter(free);
      if (ns.length >= 2) { mid = t; break; }
    }
    if (!mid) return { error: 'no spot' };
    const a = g.spawnUnit(st, 'warrior', 0, mid.q, mid.r);
    const b = g.spawnUnit(st, 'spearman', 0, ns[0].q, ns[0].r);
    const c = g.spawnUnit(st, 'archer', 0, ns[1].q, ns[1].r);
    for (const u of [a, b, c]) { u.movesLeft = 1; u.hasAttacked = false; }
    g.drainEvents(st);
    window.__game.refresh();
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const at = (p) => { const cc = rnd.tileCenter(p.q, p.r); return { x: rect.left + cc.x * k, y: rect.top + cc.y * k }; };
    return { a: { id: a.id, q: a.q, r: a.r, ...at(a) }, b: { id: b.id, q: b.q, r: b.r, ...at(b) } };
  });
  if (swap.error) throw new Error(`swap: ${swap.error}`);
  await page.mouse.click(swap.a.x, swap.a.y);
  if (!(await page.textContent('#info')).includes('Swap places')) throw new Error('swap: no button in the unit panel');
  await page.keyboard.press('s');
  if ((await page.evaluate(() => window.__game.swapPicking())) !== swap.a.id) throw new Error('swap: picking did not start');
  if (!(await page.textContent('#info')).includes('Cancel swap')) throw new Error('swap: panel does not show the picking');
  await page.screenshot({ path: 'artifacts/screenshot-swap.png' });
  await page.mouse.click(swap.b.x, swap.b.y);
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 10000 });
  const swapped = await page.evaluate((sw) => {
    const st = window.__game.getState();
    const pos = (id) => { const u = st.units.find((x) => x.id === id); return [u.q, u.r]; };
    return { a: pos(sw.a.id), b: pos(sw.b.id), undo: window.__game.canUndo(), picking: window.__game.swapPicking() };
  }, swap);
  if (swapped.a[0] !== swap.b.q || swapped.a[1] !== swap.b.r || swapped.b[0] !== swap.a.q || swapped.b[1] !== swap.a.r) {
    throw new Error(`swap: units did not trade tiles ${JSON.stringify(swapped)}`);
  }
  if (!swapped.undo || swapped.picking !== null) throw new Error(`swap: undo / picking state ${JSON.stringify(swapped)}`);
  await page.keyboard.press('z');
  const unswapped = await page.evaluate((id) => { const u = window.__game.getState().units.find((x) => x.id === id); return [u.q, u.r]; }, swap.a.id);
  if (unswapped[0] !== swap.a.q || unswapped[1] !== swap.a.r) throw new Error('swap: undo did not put the units back');

  // patrol: the panel button starts picking, a click on a known tile 2 turns away sends the unit and the
  // panel shows the patrol
  const pat = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const rnd = await import('./src/render.js');
    window.__game.newGame(31, { fog: false, happenings: false });
    const st = window.__game.getState();
    const enemy = st.units.filter((u) => u.owner === 1);
    const u = st.units.find((x) => x.owner === 0 && x.type === 'warrior');
    st.units = st.units.filter((x) => x.owner !== 0 || x.id === u.id);
    const hexDist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
    const t = Object.values(st.tiles).find((x) => !g.patrolProblem(st, u, x.q, x.r) && !g.cityAt(st, x.q, x.r)
      && g.planRoute(st, u, x.q, x.r).turns === 2 && enemy.every((e) => hexDist(e, x) > 4));
    if (!t) return { error: 'no far post' };
    window.__game.refresh();
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const at = (p) => { const cc = rnd.tileCenter(p.q, p.r); return { x: rect.left + cc.x * k, y: rect.top + cc.y * k }; };
    return { id: u.id, home: { q: u.q, r: u.r }, t: { q: t.q, r: t.r }, u: at(u), far: at(t) };
  });
  if (pat.error) throw new Error(`patrol: ${pat.error}`);
  await page.mouse.click(pat.u.x, pat.u.y);
  await page.click('#info button[data-patrol]');
  if ((await page.evaluate(() => window.__game.patrolPicking())) !== pat.id) throw new Error('patrol: picking did not start');
  if (!(await page.textContent('#info')).includes('Tap the far end of the patrol')) throw new Error('patrol: panel does not show the picking');
  await page.mouse.click(pat.far.x, pat.far.y);
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 10000 });
  const patrolled = await page.evaluate((id) => {
    const st = window.__game.getState();
    const u = st.units.find((x) => x.id === id);
    return { goto: u.goto, q: u.q, r: u.r, picking: window.__game.patrolPicking(), panel: document.getElementById('info').textContent };
  }, pat.id);
  if (!patrolled.goto || !patrolled.goto.patrol || patrolled.goto.q !== pat.t.q || patrolled.goto.patrol.q !== pat.home.q || patrolled.goto.patrol.r !== pat.home.r) {
    throw new Error(`patrol: no patrol order ${JSON.stringify(patrolled)}`);
  }
  if (patrolled.picking !== null || (patrolled.q === pat.home.q && patrolled.r === pat.home.r)) throw new Error(`patrol: did not set off ${JSON.stringify(patrolled)}`);
  if (!patrolled.panel.includes('On patrol') || !patrolled.panel.includes('End patrol')) throw new Error('patrol: panel does not show the patrol');
  await page.screenshot({ path: 'artifacts/screenshot-patrol.png' });

  // follow: the archer's panel button starts picking, a click on the warrior makes it follow; then the
  // warrior moves by click and the archer rides along next to it
  const fol = await page.evaluate(async () => {
    const rnd = await import('./src/render.js');
    window.__game.newGame(31, { fog: false, happenings: false });
    const st = window.__game.getState();
    const lead = st.units.find((x) => x.owner === 0 && x.type === 'warrior');
    const tail = st.units.find((x) => x.owner === 0 && x.type === 'archer');
    window.__game.refresh();
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const at = (p) => { const cc = rnd.tileCenter(p.q, p.r); return { x: rect.left + cc.x * k, y: rect.top + cc.y * k }; };
    return { lead: lead.id, tail: tail.id, leadAt: at(lead), tailAt: at(tail) };
  });
  await page.mouse.click(fol.tailAt.x, fol.tailAt.y);
  // screen: the archer starts next to the warrior, so its panel says it is screened
  const screenPanel = await page.textContent('#info');
  if (!screenPanel.includes('🛡 Screened by a Warrior: +25 % defense against melee')) throw new Error(`screen: archer panel does not show it ${screenPanel}`);
  await page.screenshot({ path: 'artifacts/screenshot-screen.png' });
  await page.click('#info button[data-follow]');
  if ((await page.evaluate(() => window.__game.followPicking())) !== fol.tail) throw new Error('follow: picking did not start');
  if (!(await page.textContent('#info')).includes('Tap the unit of yours this one should follow')) throw new Error('follow: panel does not show the picking');
  await page.mouse.click(fol.leadAt.x, fol.leadAt.y);
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 10000 });
  const following = await page.evaluate((id) => {
    const u = window.__game.getState().units.find((x) => x.id === id);
    return { goto: u.goto, picking: window.__game.followPicking(), panel: document.getElementById('info').textContent };
  }, fol.tail);
  if (!following.goto || following.goto.follow !== fol.lead || following.picking !== null) throw new Error(`follow: no follow order ${JSON.stringify(following)}`);
  if (!following.panel.includes('Following the Warrior') || !following.panel.includes('Stop following')) throw new Error(`follow: panel does not show it ${following.panel}`);
  // the leader marches two tiles away from the capital – the archer comes along
  const step = await page.evaluate(async (ids) => {
    const g = await import('./src/game.js');
    const rnd = await import('./src/render.js');
    const st = window.__game.getState();
    const lead = st.units.find((x) => x.id === ids.lead);
    const hexDist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
    const tail = st.units.find((x) => x.id === ids.tail);
    const [kk] = [...g.reachable(st, lead).keys()].filter((kx) => {
      const [q, r] = kx.split(',').map(Number);
      return !g.cityAt(st, q, r) && hexDist({ q, r }, tail) >= 2;
    });
    if (!kk) return { error: 'no tile for the leader' };
    const [q, r] = kk.split(',').map(Number);
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const at = (p) => { const cc = rnd.tileCenter(p.q, p.r); return { x: rect.left + cc.x * k, y: rect.top + cc.y * k }; };
    return { t: { q, r }, leadAt: at(lead), to: at({ q, r }) };
  }, fol);
  if (step.error) throw new Error(`follow: ${step.error}`);
  await page.mouse.click(step.leadAt.x, step.leadAt.y);
  await page.mouse.click(step.to.x, step.to.y);
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 10000 });
  const rode = await page.evaluate((ids) => {
    const st = window.__game.getState();
    const lead = st.units.find((x) => x.id === ids.lead);
    const tail = st.units.find((x) => x.id === ids.tail);
    const hexDist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
    return { d: hexDist(lead, tail), lead: [lead.q, lead.r], follow: tail.goto && tail.goto.follow, panel: document.getElementById('info').textContent };
  }, fol);
  if (rode.lead[0] !== step.t.q || rode.lead[1] !== step.t.r || rode.d > 1 || rode.follow !== fol.lead) throw new Error(`follow: the archer did not ride along ${JSON.stringify(rode)}`);
  if (!rode.panel.includes('Followed by Archer')) throw new Error(`follow: leader panel does not name its column ${rode.panel}`);
  await page.screenshot({ path: 'artifacts/screenshot-follow.png' });

  // go heal: a badly hurt warrior far from home gets the button; a press sends it marching to the capital
  const trip = await page.evaluate(async () => {
    const rnd = await import('./src/render.js');
    window.__game.newGame(31, { fog: false, happenings: false });
    const st = window.__game.getState();
    st.units = st.units.filter((x) => x.owner === 0);
    const w = st.units.find((x) => x.type === 'warrior');
    w.q = 2; w.r = 0; w.hp = 3;
    window.__game.refresh();
    window.scrollTo(0, 0);
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const cc = rnd.tileCenter(w.q, w.r);
    return { id: w.id, at: { x: rect.left + cc.x * k, y: rect.top + cc.y * k } };
  });
  await page.mouse.click(trip.at.x, trip.at.y);
  const tripBtn = await page.textContent('#info button[data-heal-trip]');
  if (!tripBtn.includes('Go heal') || !tripBtn.includes('whole in 4 turns')) throw new Error(`go heal: button text ${tripBtn}`);
  await page.click('#info button[data-heal-trip]');
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 10000 });
  const onTrip = await page.evaluate((id) => {
    const u = window.__game.getState().units.find((x) => x.id === id);
    return { goto: u.goto, q: u.q, r: u.r, panel: document.getElementById('info').textContent };
  }, trip.id);
  if (!onTrip.goto || onTrip.goto.heal === undefined || (onTrip.q === 2 && onTrip.r === 0)) throw new Error(`go heal: no trip ${JSON.stringify(onTrip)}`);
  if (!onTrip.panel.includes('to heal') || !onTrip.panel.includes('Cancel trip')) throw new Error(`go heal: panel ${onTrip.panel}`);
  await page.screenshot({ path: 'artifacts/screenshot-heal-trip.png' });

  // dig in: a marching warrior gets "Dig in on arrival" next to Cancel; a warrior that already moved digs in next turn
  const dig = await page.evaluate(async () => {
    const rnd = await import('./src/render.js');
    const g = await import('./src/game.js');
    window.__game.newGame(31, { fog: false, happenings: false });
    const st = window.__game.getState();
    st.units = st.units.filter((x) => x.owner === 0);
    const cap = st.cities.find((c) => c.owner === 0);
    const w = st.units.find((x) => x.type === 'warrior');
    w.q = 2; w.r = 0;
    if (g.setOrder(st, w.id, cap.q, cap.r) !== 'moved') return { error: 'no march' };
    window.__game.refresh();
    window.scrollTo(0, 0);
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const cc = rnd.tileCenter(w.q, w.r);
    return { id: w.id, at: { x: rect.left + cc.x * k, y: rect.top + cc.y * k } };
  });
  if (dig.error) throw new Error(`dig in: ${dig.error}`);
  await page.mouse.click(dig.at.x, dig.at.y);
  const holdBtn = await page.textContent('#info button[data-hold]');
  if (!holdBtn.includes('Dig in on arrival')) throw new Error(`dig in: hold button ${holdBtn}`);
  await page.click('#info button[data-hold]');
  const held = await page.evaluate((id) => {
    const u = window.__game.getState().units.find((x) => x.id === id);
    return { hold: u.goto && u.goto.hold, panel: document.getElementById('info').textContent };
  }, dig.id);
  if (held.hold !== true || !held.panel.includes('then digs in there') || !held.panel.includes('Digs in ✓')) throw new Error(`dig in: hold not set ${JSON.stringify(held)}`);
  await page.screenshot({ path: 'artifacts/screenshot-dig-in.png' });

  // orders overlay: - turns it on (the marching warrior's route is drawn, the tooltip counts it), the ⇢ button turns it off
  await page.mouse.move(5, 5);
  await page.keyboard.press('-');
  const ordersOn = await page.evaluate(() => ({ on: window.__game.ordersShown(),
    pressed: document.getElementById('orders').getAttribute('aria-pressed'), title: document.getElementById('orders').title }));
  if (!ordersOn.on || ordersOn.pressed !== 'true' || !ordersOn.title.includes('1 marching')) {
    throw new Error(`orders: - did not turn the overlay on ${JSON.stringify(ordersOn)}`);
  }
  await page.screenshot({ path: 'artifacts/screenshot-orders.png' });
  await page.click('#orders');
  if (await page.evaluate(() => window.__game.ordersShown())) throw new Error('orders: the button did not turn the overlay off');
  // cancel the march: the warrior has moved this turn, so the panel offers digging in next turn instead of fortify
  await page.click('#info button[data-cancel-order]');
  const digBtn = await page.textContent('#info button[data-fortify]');
  if (!digBtn.includes('Dig in next turn')) throw new Error(`dig in: fortify button ${digBtn}`);
  await page.click('#info button[data-fortify]');
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 10000 });
  const dug = await page.evaluate((id) => window.__game.getState().units.find((x) => x.id === id).sentry, dig.id);
  if (dug !== 'dig') throw new Error(`dig in: not digging in (${dug})`);

  // road building: a warrior next to the capital builds a road with the panel button, the tile panel names it
  const road = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const rnd = await import('./src/render.js');
    window.__game.newGame(31, { fog: false, happenings: false });
    const st = window.__game.getState();
    st.units = st.units.filter((u) => u.owner !== 0);
    st.gold[0] = 20;
    const cap = st.cities.find((c) => c.capital && c.owner === 0);
    const hexDist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
    const t = Object.values(st.tiles).find((x) => hexDist(x, cap) === 1 && g.isFree(st, x.q, x.r) && !x.road && !x.ruin
      && g.territoryOwner(st, x.q, x.r) === 0);
    if (!t) return { error: 'no tile' };
    const u = g.spawnUnit(st, 'warrior', 0, t.q, t.r);
    u.movesLeft = 2; u.hasAttacked = false;
    g.drainEvents(st);
    window.__game.refresh();
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const c = rnd.tileCenter(t.q, t.r);
    return { q: t.q, r: t.r, x: rect.left + c.x * k, y: rect.top + c.y * k };
  });
  if (road.error) throw new Error(`road: ${road.error}`);
  await page.mouse.click(road.x, road.y);
  if (!(await page.textContent('#info')).includes('Build road (4 gold)')) throw new Error('road: no button in the unit panel');
  await page.click('#info button[data-road]');
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 10000 });
  const built = await page.evaluate((p) => {
    const st = window.__game.getState();
    const t = st.tiles[`${p.q},${p.r}`];
    return { road: t.road, built: t.roadBuilt, gold: st.gold[0], log: document.getElementById('log').textContent };
  }, road);
  if (!built.road || !built.built || built.gold !== 16 || !built.log.includes('built a road')) throw new Error(`road: ${JSON.stringify(built)}`);
  await page.screenshot({ path: 'artifacts/screenshot-road.png' });

  // woodcutting: a warrior on a forest of own territory fells it with the panel button – gold, plains, stumps
  const wood = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const rnd = await import('./src/render.js');
    window.__game.newGame(31, { fog: false, happenings: false });
    const st = window.__game.getState();
    st.units = st.units.filter((u) => u.owner !== 0);
    st.gold[0] = 2;
    const cap = st.cities.find((c) => c.capital && c.owner === 0);
    const hexDist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
    const t = Object.values(st.tiles).find((x) => hexDist(x, cap) === 1 && g.isFree(st, x.q, x.r) && !x.resource && !x.ruin
      && g.territoryOwner(st, x.q, x.r) === 0);
    if (!t) return { error: 'no tile' };
    t.terrain = 'forest';
    const u = g.spawnUnit(st, 'warrior', 0, t.q, t.r);
    u.movesLeft = 2; u.hasAttacked = false;
    g.drainEvents(st);
    window.__game.refresh();
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const c = rnd.tileCenter(t.q, t.r);
    return { q: t.q, r: t.r, x: rect.left + c.x * k, y: rect.top + c.y * k };
  });
  if (wood.error) throw new Error(`woodcutting: ${wood.error}`);
  await page.mouse.click(wood.x, wood.y);
  if (!(await page.textContent('#info')).includes('Fell forest (+6 gold)')) throw new Error('woodcutting: no button in the unit panel');
  await page.click('#info button[data-fell]');
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 10000 });
  const cut = await page.evaluate((p) => {
    const st = window.__game.getState();
    const t = st.tiles[`${p.q},${p.r}`];
    return { terrain: t.terrain, felled: t.felled, gold: st.gold[0], log: document.getElementById('log').textContent };
  }, wood);
  if (cut.terrain !== 'plains' || !cut.felled || cut.gold !== 8 || !cut.log.includes('felled a forest')) throw new Error(`woodcutting: ${JSON.stringify(cut)}`);
  await page.keyboard.press('Escape');
  await page.mouse.move(wood.x, wood.y);
  if (!(await page.textContent('#info')).includes('felled forest')) throw new Error('woodcutting: the tile panel does not mention the stumps');
  await page.screenshot({ path: 'artifacts/screenshot-woodcut.png' });

  // planting: a warrior on plains of own territory plants saplings with the panel button – gold, sprouts, tile panel
  const sprout = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const rnd = await import('./src/render.js');
    window.__game.newGame(31, { fog: false, happenings: false });
    const st = window.__game.getState();
    st.units = st.units.filter((u) => u.owner !== 0);
    st.gold[0] = 5;
    const cap = st.cities.find((c) => c.capital && c.owner === 0);
    const hexDist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
    const t = Object.values(st.tiles).find((x) => hexDist(x, cap) === 1 && g.isFree(st, x.q, x.r) && !x.resource && !x.ruin
      && g.territoryOwner(st, x.q, x.r) === 0);
    if (!t) return { error: 'no tile' };
    t.terrain = 'plains';
    const u = g.spawnUnit(st, 'warrior', 0, t.q, t.r);
    u.movesLeft = 2; u.hasAttacked = false;
    g.drainEvents(st);
    window.__game.refresh();
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const c = rnd.tileCenter(t.q, t.r);
    return { q: t.q, r: t.r, x: rect.left + c.x * k, y: rect.top + c.y * k };
  });
  if (sprout.error) throw new Error(`planting: ${sprout.error}`);
  await page.mouse.click(sprout.x, sprout.y);
  if (!(await page.textContent('#info')).includes('Plant forest (3 gold)')) throw new Error('planting: no button in the unit panel');
  await page.click('#info button[data-plant]');
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 10000 });
  const sown = await page.evaluate((p) => {
    const st = window.__game.getState();
    const t = st.tiles[`${p.q},${p.r}`];
    return { terrain: t.terrain, sapling: t.sapling, turn: st.turn, gold: st.gold[0], log: document.getElementById('log').textContent };
  }, sprout);
  if (sown.terrain !== 'plains' || sown.sapling !== sown.turn + 4 || sown.gold !== 2 || !sown.log.includes('planted saplings')) {
    throw new Error(`planting: ${JSON.stringify(sown)}`);
  }
  await page.keyboard.press('Escape');
  await page.mouse.move(sprout.x, sprout.y);
  if (!(await page.textContent('#info')).includes('saplings (a forest in 4 rounds)')) throw new Error('planting: the tile panel does not mention the saplings');
  await page.screenshot({ path: 'artifacts/screenshot-plant.png' });

  // farms: a warrior on plains next to the capital lays out a farm with the panel button – gold, chronicle, faster growth
  const field = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const rnd = await import('./src/render.js');
    window.__game.newGame(31, { fog: false, happenings: false });
    const st = window.__game.getState();
    st.units = st.units.filter((u) => u.owner !== 0);
    st.gold[0] = 7;
    const cap = st.cities.find((c) => c.capital && c.owner === 0);
    const hexDist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
    const t = Object.values(st.tiles).find((x) => hexDist(x, cap) === 1 && g.isFree(st, x.q, x.r) && !x.resource && !x.ruin
      && g.territoryOwner(st, x.q, x.r) === 0);
    if (!t) return { error: 'no tile' };
    t.terrain = 'plains';
    const u = g.spawnUnit(st, 'warrior', 0, t.q, t.r);
    u.movesLeft = 2; u.hasAttacked = false;
    g.drainEvents(st);
    window.__game.refresh();
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const c = rnd.tileCenter(t.q, t.r);
    return { q: t.q, r: t.r, cap: cap.id, x: rect.left + c.x * k, y: rect.top + c.y * k };
  });
  if (field.error) throw new Error(`farms: ${field.error}`);
  await page.mouse.click(field.x, field.y);
  if (!(await page.textContent('#info')).includes('Build farm (5 gold)')) throw new Error('farms: no button in the unit panel');
  await page.click('#info button[data-farm]');
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 10000 });
  const farmed = await page.evaluate(async (p) => {
    const g = await import('./src/game.js');
    const st = window.__game.getState();
    const cap = st.cities.find((c) => c.id === p.cap);
    return { farm: st.tiles[`${p.q},${p.r}`].farm, gold: st.gold[0], log: document.getElementById('log').textContent, growth: g.growthText(st, cap) };
  }, field);
  if (farmed.farm !== true || farmed.gold !== 2 || !farmed.log.includes('laid out a farm') || !farmed.growth.includes('🌾 1 farm')) {
    throw new Error(`farms: ${JSON.stringify(farmed)}`);
  }
  await page.keyboard.press('Escape');
  await page.mouse.move(field.x, field.y);
  if (!(await page.textContent('#info')).includes('farm (the city next to it grows faster)')) throw new Error('farms: the tile panel does not mention the farm');
  await page.screenshot({ path: 'artifacts/screenshot-farm.png' });

  // stockade: a warrior next to the capital raises a palisade with the panel button – gold, chronicle, tile panel,
  // and an AI horseman's attack on it shows the shelter in the preview
  const post = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const rnd = await import('./src/render.js');
    window.__game.newGame(31, { fog: false, happenings: false });
    const st = window.__game.getState();
    st.units = st.units.filter((u) => u.owner !== 0);
    st.gold[0] = 8;
    const cap = st.cities.find((c) => c.capital && c.owner === 0);
    const hexDist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
    const t = Object.values(st.tiles).find((x) => hexDist(x, cap) === 2 && g.isFree(st, x.q, x.r) && !x.ruin
      && g.territoryOwner(st, x.q, x.r) === 0);
    if (!t) return { error: 'no tile' };
    t.terrain = 'plains';
    const u = g.spawnUnit(st, 'warrior', 0, t.q, t.r);
    u.movesLeft = 2; u.hasAttacked = false;
    g.drainEvents(st);
    window.__game.refresh();
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const c = rnd.tileCenter(t.q, t.r);
    return { q: t.q, r: t.r, id: u.id, x: rect.left + c.x * k, y: rect.top + c.y * k };
  });
  if (post.error) throw new Error(`stockade: ${post.error}`);
  await page.mouse.click(post.x, post.y);
  if (!(await page.textContent('#info')).includes('Raise stockade (6 gold)')) throw new Error('stockade: no button in the unit panel');
  await page.click('#info button[data-stockade]');
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 10000 });
  const raised = await page.evaluate(async (p) => {
    const g = await import('./src/game.js');
    const st = window.__game.getState();
    const u = g.getUnit(st, p.id);
    return { stockade: st.tiles[`${p.q},${p.r}`].stockade, gold: st.gold[0], log: document.getElementById('log').textContent,
      notes: g.unitSummary(st, u).notes };
  }, post);
  if (raised.stockade !== true || raised.gold !== 2 || !raised.log.includes('raised a stockade') || !raised.notes.includes('stockade +25 %')) {
    throw new Error(`stockade: ${JSON.stringify(raised)}`);
  }
  await page.keyboard.press('Escape');
  // the end-of-turn line under the header can change with the gold (⚑ spare gold), so the board may have moved
  const postAt = await page.evaluate(async (p) => {
    const rnd = await import('./src/render.js');
    const board = document.getElementById('board');
    const at = () => {
      const rect = board.getBoundingClientRect();
      const k = rect.width / rnd.canvasSize(window.__game.getState()).w;
      const c = rnd.tileCenter(p.q, p.r);
      return { x: rect.left + c.x * k, y: rect.top + c.y * k };
    };
    window.scrollBy(0, at().y - window.innerHeight / 2); // the click on the panel button may have scrolled the page
    return at();
  }, post);
  await page.mouse.move(postAt.x, postAt.y);
  const postTip = await page.textContent('#tooltip');
  if (!postTip.includes('stockade +25 %')) throw new Error(`stockade: the unit tooltip does not name it (${postTip})`);
  await page.screenshot({ path: 'artifacts/screenshot-stockade.png' });

  // beacon: with fog, a warrior on the edge of the capital's land lights a watch fire with the panel button –
  // gold, chronicle, the land around it stays in sight after the warrior is gone, the tile panel names it
  const fire = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const rnd = await import('./src/render.js');
    window.__game.newGame(31, { fog: true, happenings: false });
    const st = window.__game.getState();
    st.units = st.units.filter((u) => u.owner !== 0);
    st.gold[0] = 8;
    const cap = st.cities.find((c) => c.capital && c.owner === 0);
    const hexDist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
    const t = Object.values(st.tiles).find((x) => hexDist(x, cap) === 2 && g.isFree(st, x.q, x.r) && !x.ruin
      && g.territoryOwner(st, x.q, x.r) === 0);
    if (!t) return { error: 'no tile' };
    t.terrain = 'plains';
    const u = g.spawnUnit(st, 'warrior', 0, t.q, t.r);
    u.movesLeft = 2; u.hasAttacked = false;
    const fresh = [...g.beaconReveals(st, u)];
    g.drainEvents(st);
    window.__game.refresh();
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const c = rnd.tileCenter(t.q, t.r);
    return { q: t.q, r: t.r, id: u.id, fresh, x: rect.left + c.x * k, y: rect.top + c.y * k };
  });
  if (fire.error) throw new Error(`beacon: ${fire.error}`);
  if (!fire.fresh.length) throw new Error('beacon: the fire would watch nothing new');
  await page.mouse.click(fire.x, fire.y);
  if (!(await page.textContent('#info')).includes('Light beacon (5 gold)')) throw new Error('beacon: no button in the unit panel');
  await page.click('#info button[data-beacon]');
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 10000 });
  const lit = await page.evaluate(async (p) => {
    const g = await import('./src/game.js');
    const st = window.__game.getState();
    st.units = st.units.filter((u) => u.id !== p.id); // the warrior marches off, the fire keeps watch
    window.__game.refresh();
    const seen = g.visibleTiles(st, 0);
    return { beacon: st.tiles[`${p.q},${p.r}`].beacon, gold: st.gold[0], log: document.getElementById('log').textContent,
      watched: p.fresh.every((k) => seen.has(k)) };
  }, fire);
  if (lit.beacon !== true || lit.gold !== 3 || !lit.log.includes('lit a beacon') || !lit.watched) throw new Error(`beacon: ${JSON.stringify(lit)}`);
  await page.keyboard.press('Escape');
  // the taller unit panel (patrol button) pushes the beacon button below the fold, so pressing it scrolls
  // the page – scroll back and measure the tile again
  const fireAt = await page.evaluate(async (p) => {
    window.scrollTo(0, 0);
    const rnd = await import('./src/render.js');
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(window.__game.getState()).w;
    const c = rnd.tileCenter(p.q, p.r);
    return { x: rect.left + c.x * k, y: rect.top + c.y * k };
  }, fire);
  await page.mouse.move(fireAt.x, fireAt.y);
  if (!(await page.textContent('#info')).includes('beacon (the land\'s owner sees 3 tiles around)')) throw new Error('beacon: the tile panel does not mention it');
  await page.screenshot({ path: 'artifacts/screenshot-beacon.png' });

  // beacon alarm: a warrior on watch by the fire, an enemy warrior 3 tiles off (out of the sentry's own watch);
  // after the enemy turn the banner names the beacon and the woken sentry, the tile panel shows the alarm
  const watch = await page.evaluate(async (p) => {
    const g = await import('./src/game.js');
    const st = window.__game.getState();
    const hexDist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
    st.units = st.units.filter((u) => u.owner !== 1 || hexDist(u, p) > 6); // nobody else of the enemy's near
    st.gold[1] = 0; // the AI recruits nobody who could interfere
    const e = Object.values(st.tiles).find((x) => hexDist(x, p) === 3 && g.isFree(st, x.q, x.r) && !x.ruin && x.terrain !== 'water');
    if (!e) return { error: 'no tile for the enemy' };
    const enemy = g.spawnUnit(st, 'warrior', 1, e.q, e.r);
    enemy.fortified = true;
    const guard = g.spawnUnit(st, 'warrior', 0, p.q, p.r);
    guard.movesLeft = 1; guard.hasAttacked = false;
    g.sentry(st, guard.id);
    g.drainEvents(st);
    window.__game.refresh();
    return { guard: guard.id, enemy: enemy.id };
  }, fire);
  if (watch.error) throw new Error(`beacon alarm: ${watch.error}`);
  await page.evaluate(() => window.__game.endTurn());
  await page.waitForFunction(() => !window.__game.isBusy() && window.__game.getState().current === 0, null, { timeout: 20000 });
  const alarm = await page.evaluate(async (p) => {
    const g = await import('./src/game.js');
    const st = window.__game.getState();
    const guard = g.getUnit(st, p.guard);
    // the banner pushed the board down – measure the beacon tile again
    const rnd = await import('./src/render.js');
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const c = rnd.tileCenter(p.q, p.r);
    return { notice: document.getElementById('notice').textContent, alarms: g.beaconAlarms(st, 0).length, sentry: guard && guard.sentry,
      x: rect.left + c.x * k, y: rect.top + c.y * k };
  }, { ...watch, q: fire.q, r: fire.r });
  if (!alarm.alarms || !alarm.notice.includes('🏮 The beacon near') || !alarm.notice.includes('called to arms by the beacon') || alarm.sentry) {
    throw new Error(`beacon alarm: ${JSON.stringify(alarm)}`);
  }
  await page.mouse.move(alarm.x, alarm.y);
  const alarmInfo = await page.textContent('#info');
  if (!alarmInfo.includes('🏮 alarm:')) throw new Error(`beacon alarm: the tile panel does not mention it (${alarmInfo})`);
  await page.screenshot({ path: 'artifacts/screenshot-beacon-alarm.png' });

  // take aim: an archer aims with the panel button (crosshair, panel line, tooltip); a warrior's move tooltip
  // warns about an aiming enemy archer whose zone it would walk into
  const aimSet = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const rnd = await import('./src/render.js');
    window.__game.newGame(31, { fog: false, happenings: false });
    const st = window.__game.getState();
    st.units = [];
    const hexDist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
    const open = (x) => x.terrain === 'plains' && g.isFree(st, x.q, x.r) && !x.ruin && !x.road && !st.cities.some((c) => hexDist(c, x) < 2);
    const tiles = Object.values(st.tiles);
    let pick = null;
    for (const w of tiles.filter(open)) {
      const e = tiles.find((x) => hexDist(x, w) === 3 && open(x));
      const step = e && tiles.find((x) => hexDist(x, w) === 1 && hexDist(x, e) === 2 && open(x));
      const a = step && tiles.find((x) => hexDist(x, w) === 2 && hexDist(x, e) >= 4 && hexDist(x, step) >= 2 && open(x));
      if (a) { pick = { w, e, step, a }; break; }
    }
    if (!pick) return { error: 'no layout' };
    const enemy = g.spawnUnit(st, 'archer', 1, pick.e.q, pick.e.r);
    enemy.overwatch = true;
    const archer = g.spawnUnit(st, 'archer', 0, pick.a.q, pick.a.r);
    archer.movesLeft = 2; archer.hasAttacked = false;
    const warrior = g.spawnUnit(st, 'warrior', 0, pick.w.q, pick.w.r);
    warrior.movesLeft = 2; warrior.hasAttacked = false;
    g.spawnUnit(st, 'warrior', 1, st.cities.find((c) => c.owner === 1).q, st.cities.find((c) => c.owner === 1).r);
    g.drainEvents(st);
    window.__game.refresh();
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const at = (t) => { const c = rnd.tileCenter(t.q, t.r); return { x: rect.left + c.x * k, y: rect.top + c.y * k }; };
    return { archer: archer.id, a: at(pick.a), w: at(pick.w), step: at(pick.step) };
  });
  if (aimSet.error) throw new Error(`take aim: ${aimSet.error}`);
  await page.mouse.click(aimSet.w.x, aimSet.w.y);
  await page.mouse.move(aimSet.step.x, aimSet.step.y);
  const aimTip = await page.textContent('#tooltip');
  if (!aimTip.includes('🎯 An aiming archer shoots on the way')) throw new Error(`take aim: the move tooltip does not warn (${aimTip})`);
  await page.screenshot({ path: 'artifacts/screenshot-aim-warning.png' });
  await page.keyboard.press('Escape');
  await page.mouse.click(aimSet.a.x, aimSet.a.y);
  if (!(await page.textContent('#info')).includes('Take aim')) throw new Error('take aim: no button in the unit panel');
  await page.click('#info button[data-aim]');
  const aimed = await page.evaluate(async (id) => {
    const g = await import('./src/game.js');
    const st = window.__game.getState();
    return { overwatch: g.getUnit(st, id).overwatch, saved: JSON.parse(localStorage.getItem('game123-save') || '{}').units?.find((u) => u.id === id)?.overwatch };
  }, aimSet.archer);
  if (aimed.overwatch !== true || aimed.saved !== true) throw new Error(`take aim: ${JSON.stringify(aimed)}`);
  // pressing the panel button may have scrolled the page (the side panels are long): back to the top, find the archer again
  aimSet.a = await page.evaluate(async (id) => {
    window.scrollTo(0, 0);
    const rnd = await import('./src/render.js');
    const st = window.__game.getState();
    const u = st.units.find((x) => x.id === id);
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const c = rnd.tileCenter(u.q, u.r);
    return { x: rect.left + c.x * k, y: rect.top + c.y * k };
  }, aimSet.archer);
  await page.mouse.click(aimSet.a.x, aimSet.a.y);
  const aimInfo = await page.textContent('#info');
  if (!aimInfo.includes('🎯 Taking aim: shoots the first enemy')) throw new Error(`take aim: the panel does not say so (${aimInfo})`);
  await page.mouse.move(aimSet.a.x, aimSet.a.y);
  if (!(await page.textContent('#tooltip')).includes('taking aim')) throw new Error('take aim: the unit tooltip does not say so');
  await page.screenshot({ path: 'artifacts/screenshot-aim.png' });

  // rivers: large map without fog, hovering a river tile shows its description in the panel
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => { window.__game.newGame(4242, { size: 'large', fog: false }); });
  const riverTile = await page.evaluate(async () => {
    const rnd = await import('./src/render.js');
    const st = window.__game.getState();
    const t = Object.values(st.tiles).find((x) => x.rivers && x.rivers.length
      && !st.units.some((u) => u.q === x.q && u.r === x.r) && !st.cities.some((c) => c.q === x.q && c.r === x.r));
    if (!t) return null;
    const c = rnd.tileCenter(t.q, t.r);
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    return { x: rect.left + c.x * k, y: rect.top + c.y * k };
  });
  if (!riverTile) throw new Error('rivers: large map has no river');
  await page.mouse.move(riverTile.x, riverTile.y);
  const riverInfo = await page.textContent('#info');
  if (!riverInfo.includes('river')) throw new Error(`rivers: panel does not describe the river (${riverInfo})`);
  await page.screenshot({ path: 'artifacts/screenshot-rivers.png' });

  // zone of control: an enemy two tiles from the selected horseman marks the tiles next to it
  await page.setViewportSize({ width: 1280, height: 800 });
  const zoc = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const rnd = await import('./src/render.js');
    window.__game.newGame(31, { fog: false });
    const st = window.__game.getState();
    const me = st.units.find((u) => u.owner === 0);
    me.type = 'horseman';
    me.movesLeft = 4;
    const foe = st.units.find((u) => u.owner === 1);
    // put the enemy on a free passable tile at distance 3 from the horseman
    const spot = Object.values(st.tiles).find((t) => g.isFree(st, t.q, t.r)
      && Math.max(Math.abs(t.q - me.q), Math.abs(t.r - me.r), Math.abs(t.q + t.r - me.q - me.r)) === 3
      && !st.cities.some((c) => c.q === t.q && c.r === t.r));
    foe.q = spot.q; foe.r = spot.r;
    const zone = g.zocTiles(st, 0);
    const reach = g.reachable(st, me);
    const stopKey = [...reach.keys()].find((k) => zone.has(k) && !st.units.some((u) => `${u.q},${u.r}` === k));
    window.__game.refresh();
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const at = (q, r) => { const c = rnd.tileCenter(q, r); return { x: rect.left + c.x * k, y: rect.top + c.y * k }; };
    const [sq, sr] = stopKey ? stopKey.split(',').map(Number) : [0, 0];
    return { stop: stopKey ? at(sq, sr) : null, me: at(me.q, me.r) };
  });
  if (!zoc.stop) throw new Error('zoc: no reachable tile in the zone of control');
  await page.mouse.click(zoc.me.x, zoc.me.y);
  await page.mouse.move(zoc.stop.x, zoc.stop.y);
  const zocTip = await page.textContent('#tooltip');
  if (!zocTip.includes('zone of control')) throw new Error(`zoc: tooltip does not mention the zone (${zocTip})`);
  await page.screenshot({ path: 'artifacts/screenshot-zoc.png' });

  // threat overlay: T turns it on (the enemy's reach is shaded), the ⚠ button turns it off
  await page.mouse.move(5, 5);
  await page.keyboard.press('t');
  const threatOn = await page.evaluate(() => ({ on: window.__game.threatsShown(),
    pressed: document.getElementById('threats').getAttribute('aria-pressed') }));
  if (!threatOn.on || threatOn.pressed !== 'true') throw new Error(`threats: T did not turn the overlay on ${JSON.stringify(threatOn)}`);
  await page.screenshot({ path: 'artifacts/screenshot-threats.png' });
  await page.click('#threats');
  if (await page.evaluate(() => window.__game.threatsShown())) throw new Error('threats: the button did not turn the overlay off');

  // flanking: two own units next to the enemy – the attack tooltip says +20 % and the flankers get a badge
  await page.mouse.move(5, 5);
  const flank = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const hex = await import('./src/hex.js');
    const rnd = await import('./src/render.js');
    window.__game.newGame(31, { fog: false });
    const st = window.__game.getState();
    const free = (t) => t && g.isFree(st, t.q, t.r) && !st.cities.some((c) => c.q === t.q && c.r === t.r);
    const near = (p) => hex.neighbors(p.q, p.r).map((n) => g.tileAt(st, n.q, n.r)).filter(free);
    const me = st.units.find((u) => u.owner === 0);
    me.type = 'warrior'; me.hp = 10; me.movesLeft = 2; me.hasAttacked = false; me.moved = false;
    const foe = st.units.find((u) => u.owner === 1);
    // a target tile next to me with at least two more free tiles around it
    const spot = near(me).find((t) => near(t).filter((n) => hex.distance(n, me) > 0).length >= 2);
    if (!spot) return null;
    foe.q = spot.q; foe.r = spot.r;
    st.units = st.units.filter((u) => u === me || u === foe || hex.distance(u, foe) > 1);
    for (const t of near(foe).slice(0, 2)) {
      st.units.push({ id: st.nextUnitId++, type: 'warrior', owner: 0, q: t.q, r: t.r, hp: 10, movesLeft: 0, hasAttacked: true, xp: 0 });
    }
    window.__game.refresh();
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const at = (q, r) => { const c = rnd.tileCenter(q, r); return { x: rect.left + c.x * k, y: rect.top + c.y * k }; };
    return { me: at(me.q, me.r), foe: at(foe.q, foe.r), count: g.flankers(st, me, foe).length };
  });
  if (!flank || flank.count !== 2) throw new Error(`flank: setup failed ${JSON.stringify(flank)}`);
  await page.mouse.click(flank.me.x, flank.me.y);
  await page.mouse.move(flank.foe.x + 1, flank.foe.y + 1);
  const flankTip = await page.textContent('#tooltip');
  if (!flankTip.includes('Flanking attack (+20 %)')) throw new Error(`flank: tooltip does not show the bonus (${flankTip})`);
  // combat breakdown: grey lines under the preview list the strengths and factors that add up to the damage
  const flankLines = await page.evaluate(() => [...document.querySelectorAll('#tooltip .breakdown')].map((e) => e.innerText));
  if (flankLines.length !== 1 || !/Attack: Warrior 4 · flank \+20 % = /.test(flankLines[0]) || !/Defense: Warrior 3/.test(flankLines[0])
    || !/Damage 4 × [\d.]+ ÷ [\d.]+ ≈ \d+/.test(flankLines[0])) throw new Error(`breakdown: tooltip lines missing (${flankLines})`);
  await page.screenshot({ path: 'artifacts/screenshot-flank.png' });
  // high ground: the attacker's tile turns into hills – the tooltip adds the bonus
  await page.evaluate(() => {
    const st = window.__game.getState();
    const me = st.units.find((u) => u.owner === 0 && u.movesLeft > 0);
    st.tiles[`${me.q},${me.r}`].terrain = 'hills';
    window.__game.refresh();
  });
  await page.mouse.move(flank.me.x, flank.me.y); // leave the target hex so the tooltip is rebuilt
  await page.mouse.move(flank.foe.x - 1, flank.foe.y - 1);
  const highTip = await page.textContent('#tooltip');
  if (!highTip.includes('high ground +20 %')) throw new Error(`high ground: tooltip does not show the bonus (${highTip})`);
  await page.screenshot({ path: 'artifacts/screenshot-highground.png' });
  // cavalry charge: the attacker becomes a horseman that has already ridden 2 move points
  await page.evaluate(() => {
    const st = window.__game.getState();
    const me = st.units.find((u) => u.owner === 0 && u.movesLeft > 0);
    me.type = 'horseman'; me.movesLeft = 2;
    const foe = st.units.find((u) => u.owner === 1 && st.units.some((m) => m === me) && Math.abs(u.q - me.q) + Math.abs(u.r - me.r) <= 2);
    if (foe) st.tiles[`${foe.q},${foe.r}`].terrain = 'plains';
    window.__game.refresh();
  });
  await page.mouse.move(flank.me.x, flank.me.y);
  await page.mouse.move(flank.foe.x + 1, flank.foe.y - 1);
  const chargeTip = await page.textContent('#tooltip');
  if (!chargeTip.includes('charge +25 %')) throw new Error(`charge: tooltip does not show the bonus (${chargeTip})`);
  if (!(await page.textContent('#info')).includes('charge ready')) throw new Error('charge: the unit panel does not say "charge ready"');
  await page.screenshot({ path: 'artifacts/screenshot-charge.png' });

  // save file: the button downloads the game, loading the file through the file input restores it,
  // a broken file shows an error and keeps the current game
  await page.evaluate(() => { window.__game.newGame(55, { fog: false }); window.__game.endTurn(); });
  await page.waitForFunction(() => !window.__game.isBusy());
  const before = await page.evaluate(() => ({ turn: window.__game.getState().turn, units: window.__game.getState().units.length }));
  await page.evaluate(() => { document.getElementById('file-panel').open = true; });
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save-file')]);
  if (!/^hex-realm-turn-\d+-\d{4}-\d\d-\d\d\.json$/.test(download.suggestedFilename())) {
    throw new Error(`save file: odd file name ${download.suggestedFilename()}`);
  }
  const { readFile } = await import('node:fs/promises');
  const saved = await readFile(await download.path(), 'utf8');
  if (JSON.parse(saved).format !== 'hex-realm-save') throw new Error('save file: wrong format field');
  await page.evaluate(() => window.__game.newGame(56, { fog: false }));
  await page.setInputFiles('#file-input', { name: 'game.json', mimeType: 'application/json', buffer: Buffer.from(saved) });
  await page.waitForFunction((t) => window.__game.getState().turn === t, before.turn);
  const loaded = await page.evaluate(() => ({ turn: window.__game.getState().turn, units: window.__game.getState().units.length,
    seed: window.__game.getState().seed, status: document.getElementById('file-status').textContent }));
  if (loaded.seed !== 55 || loaded.units !== before.units || !loaded.status.includes('Loaded')) {
    throw new Error(`save file: load did not restore the game ${JSON.stringify(loaded)}`);
  }
  await page.setInputFiles('#file-input', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"oops":') });
  await page.waitForFunction(() => document.getElementById('file-status').className === 'bad');
  if ((await page.evaluate(() => window.__game.getState().seed)) !== 55) throw new Error('save file: a broken file replaced the game');

  // save slots: keep the game in slot 1, start another one, load slot 1 back (second press confirms);
  // a full slot is overwritten only on the second press
  const slotBtn = (slot, act) => `#slots li[data-slot="${slot}"] button[data-act="${act}"]`;
  await page.evaluate(() => { for (let i = 1; i <= 3; i++) localStorage.removeItem(`game123-slot-${i}`); });
  await page.evaluate(() => { document.getElementById('file-panel').open = false; document.getElementById('file-panel').open = true; });
  if (!(await page.isDisabled(slotBtn(1, 'load')))) throw new Error('save slots: an empty slot can be loaded');
  await page.click(slotBtn(1, 'save'));
  const kept = await page.textContent('#slots li[data-slot="1"]');
  if (!kept.includes(`Turn ${before.turn} ·`) || !kept.includes('saved ')) throw new Error(`save slots: slot 1 after keeping: ${kept}`);
  await page.evaluate(() => window.__game.newGame(58, { fog: false }));
  await page.click(slotBtn(1, 'load'));
  if ((await page.evaluate(() => window.__game.getState().seed)) !== 58) throw new Error('save slots: the first press already loaded');
  if ((await page.textContent(slotBtn(1, 'load'))) !== 'Load?') throw new Error('save slots: load is not asking for confirmation');
  await page.click(slotBtn(1, 'load'));
  const fromSlot = await page.evaluate(() => ({ seed: window.__game.getState().seed, turn: window.__game.getState().turn,
    status: document.getElementById('file-status').textContent }));
  if (fromSlot.seed !== 55 || fromSlot.turn !== before.turn || !fromSlot.status.includes('Loaded slot 1')) {
    throw new Error(`save slots: loading slot 1 ${JSON.stringify(fromSlot)}`);
  }
  await page.evaluate(() => { window.__game.getState().turn = 9; });
  await page.click(slotBtn(1, 'save'));
  if (!(await page.textContent('#slots li[data-slot="1"]')).includes(`Turn ${before.turn} ·`)) throw new Error('save slots: overwritten on the first press');
  await page.click(slotBtn(1, 'save'));
  if (!(await page.textContent('#slots li[data-slot="1"]')).includes('Turn 9 ·')) throw new Error('save slots: not overwritten on the second press');
  await page.evaluate((t) => { window.__game.getState().turn = t; }, before.turn);
  await page.click(slotBtn(2, 'save'));

  // restart turn: after the AI's turn the checkpoint is kept; nothing done → disabled; after a change the
  // first press only arms, the second brings the board back; U does the same from the keyboard
  await page.evaluate(() => { window.__game.newGame(60, { fog: false }); window.__game.endTurn(); });
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 15000 });
  await page.evaluate(() => { document.getElementById('file-panel').open = false; document.getElementById('file-panel').open = true; });
  const startGold = await page.evaluate(() => window.__game.getState().gold[0]);
  if (!(await page.isDisabled('#restart-turn'))) throw new Error('restart turn: enabled before anything was done');
  await page.evaluate(() => { window.__game.getState().gold[0] += 7; window.__game.refresh(); });
  if (await page.isDisabled('#restart-turn')) throw new Error('restart turn: disabled after a change');
  await page.click('#restart-turn');
  const armedRestart = await page.evaluate(() => ({ gold: window.__game.getState().gold[0], label: document.getElementById('restart-turn').textContent }));
  if (armedRestart.gold !== startGold + 7 || !armedRestart.label.includes('Press again')) throw new Error(`restart turn: first press ${JSON.stringify(armedRestart)}`);
  await page.click('#restart-turn');
  const restarted = await page.evaluate(() => ({ gold: window.__game.getState().gold[0], status: document.getElementById('file-status').textContent,
    disabled: document.getElementById('restart-turn').disabled }));
  if (restarted.gold !== startGold || !restarted.status.includes('restarted') || !restarted.disabled) {
    throw new Error(`restart turn: second press ${JSON.stringify(restarted)}`);
  }
  await page.evaluate(() => { window.__game.getState().gold[0] += 3; window.__game.refresh(); });
  await page.keyboard.press('u');
  await page.keyboard.press('u');
  if ((await page.evaluate(() => window.__game.getState().gold[0])) !== startGold) throw new Error('restart turn: U did not restart the turn');

  // earlier turns: the start of turn 1 is listed (newest first, the turn in progress is not); the first press
  // on Back only arms, the second goes back to turn 1 and the list is empty again; after another turn it shows up
  const historyRows = () => page.$$eval('#history li', (lis) => lis.map((li) => li.textContent));
  const rows = await historyRows();
  if (rows.length !== 1 || !rows[0].includes('Turn 1 · 1 turn ago') || await page.isHidden('#history-box')) {
    throw new Error(`earlier turns: list ${JSON.stringify(rows)}`);
  }
  await page.click('#history button[data-act="rewind"]');
  if ((await page.evaluate(() => window.__game.getState().turn)) !== 2) throw new Error('earlier turns: the first press already went back');
  if ((await page.textContent('#history button[data-act="rewind"]')) !== 'Go back?') throw new Error('earlier turns: Back is not asking for confirmation');
  await page.click('#history button[data-act="rewind"]');
  const rewound = await page.evaluate(() => ({ turn: window.__game.getState().turn, status: document.getElementById('file-status').textContent,
    hidden: document.getElementById('history-box').hidden }));
  if (rewound.turn !== 1 || !rewound.status.includes('Back at the start of turn 1') || !rewound.hidden) {
    throw new Error(`earlier turns: going back ${JSON.stringify(rewound)}`);
  }
  await page.evaluate(() => window.__game.endTurn());
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 15000 });
  const laterRows = await historyRows();
  if (laterRows.length !== 1 || !laterRows[0].includes("Turn 1 ·")) throw new Error(`earlier turns: after the next turn ${JSON.stringify(laterRows)}`);
  await page.evaluate(() => { window.__game.getState().gold[0] += 2; window.__game.refresh(); });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => document.getElementById('file-panel').scrollIntoView());
  if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) {
    throw new Error('save file: panel causes horizontal scroll on mobile');
  }
  await page.screenshot({ path: 'artifacts/screenshot-file.png' });
  // the slot list makes the panel taller: close it and scroll back so the map is in view for the next checks
  await page.evaluate(() => { document.getElementById('file-panel').open = false; window.scrollTo(0, 0); });

  // seasons: the end of round 9 brings winter – header badge, banner news, snow on the map; a unit of ours
  // standing outside our territory shows the frost warning in its panel
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.evaluate(() => { window.__game.newGame(57, { fog: false, happenings: false }); window.__game.setAnimSpeed(0.05); });
  const springBadge = await page.evaluate(() => ({ text: document.getElementById('season').textContent, hidden: document.getElementById('season').hidden }));
  if (springBadge.hidden || springBadge.text !== '🌱 Spring') throw new Error(`seasons: spring badge ${JSON.stringify(springBadge)}`);
  await page.evaluate(() => { window.__game.getState().turn = 9; window.__game.refresh(); });
  await page.evaluate(() => window.__game.endTurn());
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 15000 });
  const winter = await page.evaluate(() => ({ turn: window.__game.getState().turn, badge: document.getElementById('season').textContent,
    title: document.getElementById('season').title, notice: document.getElementById('notice').textContent, hidden: document.getElementById('notice').hidden }));
  if (winter.turn !== 10 || winter.badge !== '❄ Winter' || !winter.title.includes('Spring in 3 turns') || winter.hidden || !winter.notice.includes('Winter has come')) {
    throw new Error(`seasons: winter ${JSON.stringify(winter)}`);
  }
  const coldPt = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const rnd = await import('./src/render.js');
    const st = window.__game.getState();
    const u = st.units.find((x) => x.owner === 0);
    const spot = Object.values(st.tiles).find((t) => g.isPassable(st, t.q, t.r) && !g.unitAt(st, t.q, t.r) && !g.cityAt(st, t.q, t.r)
      && g.territoryOwner(st, t.q, t.r) === undefined);
    u.q = spot.q; u.r = spot.r; u.hp = 5;
    window.__game.refresh();
    const p = rnd.tileCenter(spot.q, spot.r);
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    return { x: rect.left + p.x * k, y: rect.top + p.y * k };
  });
  await page.keyboard.press('Escape');
  await page.mouse.click(coldPt.x, coldPt.y);
  const frostLine = await page.evaluate(() => document.querySelector('#info .frost')?.textContent || '');
  if (!/Winter outside your territory: no healing, −1 HP/.test(frostLine)) throw new Error(`seasons: frost line "${frostLine}"`);
  const frostTip = await page.evaluate(() => document.getElementById('advisor').textContent);
  if (!frostTip.includes('is out in the winter cold')) throw new Error(`seasons: no advisor frost hint in "${frostTip}"`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: 'artifacts/screenshot-winter.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) {
    throw new Error('seasons: horizontal scroll on mobile');
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: 'artifacts/screenshot-winter-mobile.png' });
  // winter camp: the fortify button offers it, F digs the unit in and the panel says it won't freeze
  const campBtn = await page.evaluate(() => document.querySelector('#info button[data-fortify]')?.textContent || '');
  if (!campBtn.includes('winter camp')) throw new Error(`winter camp: fortify button "${campBtn}"`);
  await page.keyboard.press('f');
  await page.setViewportSize({ width: 1280, height: 900 });
  const campPt = await page.evaluate(async () => {
    const rnd = await import('./src/render.js');
    const st = window.__game.getState();
    const u = st.units.find((x) => x.owner === 0 && x.fortified);
    const p = rnd.tileCenter(u.q, u.r);
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    return { x: rect.left + p.x * k, y: rect.top + p.y * k };
  });
  await page.keyboard.press('Escape');
  await page.mouse.click(campPt.x, campPt.y);
  const camp = await page.evaluate(() => ({ line: document.querySelector('#info .frost')?.textContent || '',
    tip: document.getElementById('advisor').textContent, hp: window.__game.getState().units.find((x) => x.fortified && x.owner === 0)?.hp }));
  if (!camp.line.includes('Winter camp') || camp.tip.includes('is out in the winter cold') || camp.hp !== 5) {
    throw new Error(`winter camp: ${JSON.stringify(camp)}`);
  }
  await page.screenshot({ path: 'artifacts/screenshot-camp.png' });

  // treasury: a click on the header gold opens the ledger, its total matches the header, a restless city
  // shows its lost gold, the sack line says what a lost city would cost, a city row selects the city, I closes it again; no horizontal scroll on a phone
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.evaluate(() => {
    window.__game.newGame(2, { fog: false });
    const st = window.__game.getState();
    const c = st.cities.find((x) => x.id === 5);
    c.owner = 0; c.unrest = 2;
    st.gold[0] = 40; // the sack line: a quarter (10) for a city, half (20) for the capital
    window.__game.refresh();
  });
  await page.click('#treasury-open');
  await page.waitForFunction(() => document.querySelectorAll('#treasury .ledger-city').length > 0, null, { timeout: 5000 });
  const ledger = await page.evaluate(() => ({
    open: document.getElementById('treasury-panel').open,
    income: document.getElementById('income').textContent,
    count: document.getElementById('treasury-count').textContent,
    total: document.querySelector('#treasury .ledger li.total .g')?.textContent || '',
    rows: [...document.querySelectorAll('#treasury .ledger-city')].map((b) => b.textContent.replace(/\s+/g, ' ').trim()),
    text: document.getElementById('treasury').textContent,
  }));
  if (!ledger.open || ledger.total !== ledger.income || !ledger.count.startsWith(ledger.income) || ledger.rows.length !== 2
    || !ledger.rows[0].startsWith('★') || !ledger.rows.some((r) => r.includes('unrest: −')) || !/Losing \d+ gold a turn: unrest\./.test(ledger.text)
    || !ledger.text.includes('🏴 A city lost to the enemy is sacked – it carries off gold: a city −10, your capital −20.')) {
    throw new Error(`treasury: ${JSON.stringify(ledger)}`);
  }
  await page.evaluate(() => document.getElementById('treasury-panel').scrollIntoView());
  await page.screenshot({ path: 'artifacts/screenshot-treasury.png' });
  await page.click('#treasury .ledger-city[data-ledger-city="5"]');
  if (!(await page.textContent('#info')).includes(await page.evaluate(() => window.__game.getState().cities.find((x) => x.id === 5).name))) {
    throw new Error('treasury: clicking a city row does not select it');
  }
  await page.setViewportSize({ width: 390, height: 844 });
  if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) throw new Error('treasury: horizontal scroll on mobile');
  await page.evaluate(() => document.getElementById('treasury-panel').scrollIntoView());
  await page.screenshot({ path: 'artifacts/screenshot-treasury-mobile.png' });
  await page.keyboard.press('i');
  if (await page.evaluate(() => document.getElementById('treasury-panel').open)) throw new Error('treasury: I does not close it');

  // bounty: a famous own hero shows the bounty on its head in the unit panel
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.evaluate(() => {
    window.__game.newGame(2, { fog: false });
    const st = window.__game.getState();
    const u = st.units.find((x) => x.owner === 0);
    u.name = 'Ivo'; u.xp = 4; u.kills = 4;
    window.__game.nextUnit();
    window.__game.refresh();
  });
  const bountyText = await page.textContent('#info');
  if (!bountyText.includes('💰 Bounty on its head: 4 gold (the enemy earns it for destroying it)')) {
    throw new Error(`bounty: unit panel says ${bountyText}`);
  }
  await page.locator('#info').screenshot({ path: 'artifacts/screenshot-bounty.png' });

  // champion guard: the worn-down famous hero with an enemy in reach gets an advisor warning
  const champ = await page.evaluate(() => {
    const st = window.__game.getState();
    const u = st.units.find((x) => x.owner === 0 && x.name === 'Ivo');
    u.hp = Math.floor(u.hp / 2);
    const d = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;
    const open = (x) => x.terrain !== 'water' && x.terrain !== 'mountains'
      && !st.cities.some((c) => c.q === x.q && c.r === x.r) && !st.units.some((v) => v.q === x.q && v.r === x.r);
    const out = Object.values(st.tiles).find((x) => d(x, u) === 1 && open(x)); // out of the city, where it heals anyway
    u.q = out.q; u.r = out.r;
    const t = Object.values(st.tiles).find((x) => d(x, u) === 2 && open(x));
    st.units.push({ id: 9999, type: 'warrior', owner: 1, q: t.q, r: t.r, hp: 10, movesLeft: 1, hasAttacked: false, xp: 0 });
    const panel = document.getElementById('advisor-panel');
    panel.open = true;
    window.__game.refresh();
    return document.getElementById('advisor').textContent;
  });
  if (!champ.includes('if it falls, the enemy collects a bounty of 4 gold')) throw new Error(`champion: advisor says ${champ}`);
  await page.evaluate(() => document.getElementById('advisor-panel').scrollIntoView());
  await page.screenshot({ path: 'artifacts/screenshot-champion.png' });

  // attack outlook: enemies next to the selected hero carry a badge, the unit panel counts them
  const outlook = await page.evaluate(() => {
    const st = window.__game.getState();
    st.units = st.units.filter((x) => x.id !== 9999);
    const u = st.units.find((x) => x.owner === 0 && x.name === 'Ivo');
    u.hp = 10;
    const d = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;
    const open = (x) => x.terrain !== 'water' && x.terrain !== 'mountains'
      && !st.cities.some((c) => c.q === x.q && c.r === x.r) && !st.units.some((v) => v.q === x.q && v.r === x.r);
    const [a, b] = Object.values(st.tiles).filter((x) => d(x, u) === 1 && open(x));
    st.units.push({ id: 9998, type: 'archer', owner: 1, q: a.q, r: a.r, hp: 1, movesLeft: 1, hasAttacked: false, xp: 0 });
    st.units.push({ id: 9997, type: 'spearman', owner: 1, q: b.q, r: b.r, hp: 10, movesLeft: 1, hasAttacked: false, xp: 0, fortified: true });
    window.__game.refresh();
    return document.getElementById('info').textContent;
  });
  if (!/⚔ In reach: 1 sure kill, 1 \w+/.test(outlook)) throw new Error(`outlook: unit panel says ${outlook}`);
  await page.evaluate(() => document.getElementById('board').scrollIntoView());
  await page.screenshot({ path: 'artifacts/screenshot-outlook.png' });

  // move exposure: hovering a tile the selected unit can move to shows what could strike it there
  const expo = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const rnd = await import('./src/render.js');
    window.__game.newGame(31, { fog: false, happenings: false });
    const st = window.__game.getState();
    st.units = [];
    const cap = st.cities.find((c) => c.capital && c.owner === 0);
    const hexDist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
    const open = (x) => g.isFree(st, x.q, x.r) && !st.cities.some((c) => c.q === x.q && c.r === x.r);
    const home = Object.values(st.tiles).find((x) => hexDist(x, cap) === 1 && open(x));
    home.terrain = 'plains';
    const u = g.spawnUnit(st, 'warrior', 0, home.q, home.r);
    u.movesLeft = 2; u.hasAttacked = false;
    const dest = Object.values(st.tiles).find((x) => hexDist(x, home) === 1 && open(x)
      && Object.values(st.tiles).some((y) => hexDist(y, x) === 3 && hexDist(y, home) >= 3 && open(y)));
    const spot = Object.values(st.tiles).find((y) => hexDist(y, dest) === 3 && hexDist(y, home) >= 3 && open(y));
    g.spawnUnit(st, 'archer', 1, spot.q, spot.r);
    g.drainEvents(st);
    window.__game.refresh();
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const at = (t) => { const c = rnd.tileCenter(t.q, t.r); return { x: rect.left + c.x * k, y: rect.top + c.y * k }; };
    const expect = g.exposureText(g.moveExposure(st, u, dest.q, dest.r));
    return { unit: at(home), dest: at(dest), spot: at(spot), expect };
  });
  await page.mouse.click(expo.unit.x, expo.unit.y);
  await page.mouse.move(expo.dest.x, expo.dest.y);
  const expoTip = await page.textContent('#tooltip');
  if (!expo.expect.includes('1 enemy can strike here next turn') || !expoTip.includes(expo.expect)) {
    throw new Error(`exposure: expected ${expo.expect}, tooltip says ${expoTip}`);
  }
  await page.screenshot({ path: 'artifacts/screenshot-exposure.png' });
  // a close-up of the badge at the end of the path, without the tooltip over it
  await page.evaluate(() => { document.getElementById('tooltip').style.visibility = 'hidden'; });
  await page.screenshot({ path: 'artifacts/screenshot-exposure-badge.png', clip: { x: Math.max(0, expo.dest.x - 90), y: Math.max(0, expo.dest.y - 70), width: 180, height: 140 } });
  await page.evaluate(() => { document.getElementById('tooltip').style.visibility = ''; });

  // strike planner: an own archer 2 tiles from the enemy archer can shoot it this turn
  await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const st = window.__game.getState();
    const e = st.units.find((x) => x.owner === 1);
    const hexDist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
    const t = Object.values(st.tiles).find((y) => hexDist(y, e) === 2 && g.isPassable(st, y.q, y.r) && !g.unitAt(st, y.q, y.r) && !g.cityAt(st, y.q, y.r));
    g.spawnUnit(st, 'archer', 0, t.q, t.r);
    Object.assign(g.unitAt(st, t.q, t.r), { movesLeft: 1, hasAttacked: false }); // fresh recruits wait a turn
    g.drainEvents(st);
    window.__game.refresh();
  });
  // enemy reach: clicking the visible enemy archer selects it and the unit panel tells its next turn
  await page.mouse.click(expo.spot.x, expo.spot.y);
  const reach = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const st = window.__game.getState();
    const e = st.units.find((x) => x.owner === 1);
    const r = g.enemyReach(st, e, 0);
    return { selected: window.__game.selectedId() === e.id, expect: g.reachText(st, r), info: document.getElementById('info').textContent, moves: r.moves.size };
  });
  if (!reach.selected || reach.moves === 0 || !reach.info.includes(`👣 ${reach.expect}`)) {
    throw new Error(`enemy reach: expected "${reach.expect}" in the panel, got ${reach.info}`);
  }
  await page.screenshot({ path: 'artifacts/screenshot-reach.png' });
  const strikes = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const st = window.__game.getState();
    const e = st.units.find((x) => x.owner === 1);
    const p = g.strikePlan(st, e, 0, g.visibleTiles(st, 0));
    return { n: p.strikes.length, expect: g.strikeText(st, p), line: document.querySelector('#info .strikes')?.textContent || '' };
  });
  if (strikes.n < 1 || strikes.line !== `⚔ ${strikes.expect}`) {
    throw new Error(`strike planner: expected "⚔ ${strikes.expect}" (${strikes.n} strikes), got "${strikes.line}"`);
  }
  // strike order: two worn-out warriors next to the enemy archer (back at full HP) – the plan numbers the strikes, the panel says the order
  const strikeOrder = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const st = window.__game.getState();
    const e = st.units.find((x) => x.owner === 1);
    const hexDist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
    const spots = Object.values(st.tiles).filter((t) => hexDist(t, e) === 1 && g.isFree(st, t.q, t.r) && !g.cityAt(st, t.q, t.r)).slice(0, 2);
    for (const t of spots) Object.assign(g.spawnUnit(st, 'warrior', 0, t.q, t.r), { movesLeft: 2, hasAttacked: false, hp: 3 }); // worn out: one strike won't do
    e.hp = (await import('./src/rules.js')).UNIT_TYPES[e.type].hp;
    g.drainEvents(st);
    window.__game.refresh();
    const p = g.strikePlan(st, e, 0, g.visibleTiles(st, 0));
    return { needed: p.strikes.filter((x) => !x.spare).length, orders: p.strikes.map((x) => x.order), expect: g.strikeText(st, p),
      line: document.querySelector('#info .strikes')?.textContent || '', selected: window.__game.selectedId() === e.id };
  });
  if (!strikeOrder.selected || strikeOrder.needed < 2 || strikeOrder.line !== `⚔ ${strikeOrder.expect}` || !strikeOrder.line.includes('in this order: 1. ')) {
    throw new Error(`strike order: ${JSON.stringify(strikeOrder)}`);
  }
  await page.screenshot({ path: 'artifacts/screenshot-strike-order.png' });
  // focus fire: the two warriors healed, the target a fresh warrior – neither can finish it alone, together they can;
  // the advisor flags it and a click on the hint selects the enemy so the strike plan shows
  const together = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const st = window.__game.getState();
    const e = st.units.find((x) => x.owner === 1);
    Object.assign(e, { type: 'warrior', hp: 10 });
    for (const u of st.units.filter((x) => x.owner === 0 && x.type === 'warrior')) u.hp = 10;
    const panel = document.getElementById('advisor-panel');
    if (!panel.open) panel.open = true;
    window.__game.refresh();
    const f = g.focusTarget(st, 0, [e], g.visibleTiles(st, 0));
    return { target: e.id, focus: !!f, row: !!document.querySelector('#advisor .tip-row.together') };
  });
  if (!together.focus || !together.row) throw new Error(`focus fire advisor: ${JSON.stringify(together)}`);
  await page.click('#advisor .tip-row.together');
  const togetherSel = await page.evaluate(() => ({ id: window.__game.selectedId(), line: document.querySelector('#info .strikes')?.textContent || '' }));
  if (togetherSel.id !== together.target || !togetherSel.line.includes('enough to destroy it')) {
    throw new Error(`focus fire advisor: the hint did not select the target (${JSON.stringify(togetherSel)})`);
  }
  await page.screenshot({ path: 'artifacts/screenshot-together.png' });
  // carry out the plan: the panel button moves and strikes in order, the banner sums it up, the enemy is gone
  const planBtn = await page.$('#info button[data-strike-plan]');
  if (!planBtn) throw new Error('strike plan: no "Strike in this order" button for a 2-strike plan');
  await planBtn.click();
  await page.waitForFunction(() => !window.__game.isBusy(), null, { timeout: 15000 });
  const carried = await page.evaluate((id) => ({ gone: !window.__game.getState().units.some((u) => u.id === id),
    notice: document.getElementById('notice').textContent }), together.target);
  if (!carried.gone || !/Strike plan carried out: 2 of 2 strikes – the enemy Warrior is destroyed/.test(carried.notice)) {
    throw new Error(`strike plan: ${JSON.stringify(carried)}`);
  }

  // healing forecast: a wounded warrior next to the capital tells how it heals; hovering the capital says it heals there
  const healing = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const rnd = await import('./src/render.js');
    window.__game.newGame(31, { fog: false, happenings: false });
    const st = window.__game.getState();
    st.units = [];
    const cap = st.cities.find((c) => c.capital && c.owner === 0);
    const hexDist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
    const home = Object.values(st.tiles).find((x) => hexDist(x, cap) === 1 && g.isFree(st, x.q, x.r));
    home.terrain = 'plains';
    const u = g.spawnUnit(st, 'warrior', 0, home.q, home.r);
    u.hp = 4; u.movesLeft = 2; u.hasAttacked = false; u.moved = false;
    g.drainEvents(st);
    window.__game.refresh();
    window.__healSpot = { home, cap };
    return { expect: g.healText(g.healForecast(st, u)), capHeal: g.healAt(st, u, cap.q, cap.r).heal, rest: g.restText(st, g.restSpot(st, u)) };
  });
  // the panels above re-laid out – let the page settle before measuring the tiles on screen
  await page.waitForTimeout(400);
  Object.assign(healing, await page.evaluate(async () => {
    const rnd = await import('./src/render.js');
    const st = window.__game.getState();
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(st).w;
    const at = (t) => { const c = rnd.tileCenter(t.q, t.r); return { x: rect.left + c.x * k, y: rect.top + c.y * k }; };
    return { unit: at(window.__healSpot.home), cap: at(window.__healSpot.cap) };
  }));
  await page.mouse.click(healing.unit.x, healing.unit.y);
  await page.mouse.move(healing.cap.x, healing.cap.y);
  const healInfo = await page.textContent('#info');
  const healTip = await page.textContent('#tooltip');
  if (!healing.expect.startsWith('✚ +2 HP') || !healInfo.includes(healing.expect)
    || !healTip.includes(`✚ heals +${healing.capHeal} HP here at the end of the turn`)) {
    throw new Error(`healing forecast: panel "${healInfo}", tooltip "${healTip}", expected "${healing.expect}"`);
  }
  await page.screenshot({ path: 'artifacts/screenshot-heal.png' });
  // rest spot: the capital heals it a turn sooner – the panel says so and the map marks it
  if (!healing.rest.startsWith('✚ Better rest in reach: ') || !healInfo.includes(healing.rest)) {
    throw new Error(`rest spot: panel "${healInfo}", expected "${healing.rest}"`);
  }
  await page.mouse.move(5, 5);
  await page.screenshot({ path: 'artifacts/screenshot-rest.png', clip: await page.evaluate(() => {
    const r = document.getElementById('board').getBoundingClientRect();
    return { x: Math.max(0, r.left), y: Math.max(0, r.top), width: Math.min(r.width, 900), height: Math.min(r.height, 700) };
  }) });

  // army recovery: the army panel counts the wounded warrior and shows its turns of rest under the HP
  const armyHeal = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const st = window.__game.getState();
    const u = st.units.find((x) => x.owner === 0);
    document.getElementById('army-panel').open = true;
    window.__game.refresh();
    document.getElementById('army-panel').scrollIntoView();
    return { turns: g.healForecast(st, u).turns, count: document.getElementById('army-count').textContent,
      hp: document.querySelector('#army .hp')?.textContent || '', title: document.querySelector('#army .hp')?.title || '' };
  });
  if (!armyHeal.count.includes('1 wounded') || armyHeal.hp !== `4/10✚ ${armyHeal.turns}` || !armyHeal.title.includes(`${armyHeal.turns} turns`)) {
    throw new Error(`army recovery: ${JSON.stringify(armyHeal)}`);
  }
  await page.screenshot({ path: 'artifacts/screenshot-army-heal.png' });
  await page.evaluate(() => { document.getElementById('army-panel').open = false; });

  // gang-up warning: three enemy warriors two tiles east of a lone warrior – the advisor warns, a click selects it
  const gang = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    window.__game.newGame(31, { fog: false, happenings: false });
    const st = window.__game.getState();
    st.units = [];
    const hexDist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
    const open = (t) => g.isFree(st, t.q, t.r) && !g.cityAt(st, t.q, t.r);
    const far = (t) => st.cities.every((c) => hexDist(c, t) >= 3);
    for (const t of Object.values(st.tiles).filter((x) => open(x) && far(x))) {
      const east = Object.values(st.tiles).filter((x) => hexDist(x, t) === 2 && open(x))
        .sort((a, b) => (b.q + b.r / 2) - (a.q + a.r / 2) || a.r - b.r).slice(0, 3);
      if (east.length < 3) continue;
      const u = Object.assign(g.spawnUnit(st, 'warrior', 0, t.q, t.r), { movesLeft: 2, hasAttacked: false });
      const foes = east.map((x) => g.spawnUnit(st, 'warrior', 1, x.q, x.r));
      const risk = g.gangUpRisk(st, 0, g.visibleTiles(st, 0), g.exploredTiles(st, 0));
      if (risk && risk.unit.id === u.id) {
        g.drainEvents(st);
        const panel = document.getElementById('advisor-panel');
        if (!panel.open) panel.open = true;
        window.__game.refresh();
        return { id: u.id, expect: g.gangUpText(st, risk), row: document.querySelector('#advisor .tip-row.gangup')?.textContent || '' };
      }
      st.units = st.units.filter((x) => x !== u && !foes.includes(x));
    }
    return null;
  });
  if (!gang || !gang.row.includes(gang.expect)) throw new Error(`gang-up warning: ${JSON.stringify(gang)}`);
  await page.click('#advisor .tip-row.gangup');
  const gangSel = await page.evaluate(() => window.__game.selectedId());
  if (gangSel !== gang.id) throw new Error(`gang-up warning: the hint did not select the unit (${gangSel})`);
  await page.screenshot({ path: 'artifacts/screenshot-gangup.png' });

  // vantage points: a selected warrior two tiles from an enemy in the open sees a badge on the wood next to it,
  // hovering that tile names the ambush and the damage
  const van = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    const rnd = await import('./src/render.js');
    window.__game.newGame(31, { fog: false, happenings: false, seasons: false });
    const st = window.__game.getState();
    st.units = [];
    const hexDist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
    const tiles = Object.values(st.tiles);
    const open = (x) => g.isFree(st, x.q, x.r) && !st.cities.some((c) => hexDist(c, x) <= 1) && g.isPassable(st, x.q, x.r) && !x.rivers?.length;
    for (const foeAt of tiles.filter(open)) {
      const post = tiles.find((x) => hexDist(x, foeAt) === 1 && open(x));
      const home = post && tiles.find((x) => hexDist(x, post) === 1 && hexDist(x, foeAt) === 2 && open(x));
      if (!home) continue;
      for (const x of tiles.filter((y) => hexDist(y, foeAt) <= 3 && y.terrain !== 'water' && y.terrain !== 'mountain')) x.terrain = 'plains';
      post.terrain = 'forest';
      const u = Object.assign(g.spawnUnit(st, 'warrior', 0, home.q, home.r), { movesLeft: 2, hasAttacked: false });
      g.spawnUnit(st, 'horseman', 1, foeAt.q, foeAt.r);
      g.drainEvents(st);
      const spots = g.vantagePoints(st, u);
      const spot = g.vantageAt(spots, post.q, post.r);
      if (!spot) { st.units = []; continue; }
      window.__game.refresh();
      const rect = document.getElementById('board').getBoundingClientRect();
      const k = rect.width / rnd.canvasSize(st).w;
      const at = (t) => { const c = rnd.tileCenter(t.q, t.r); return { x: rect.left + c.x * k, y: rect.top + c.y * k }; };
      return { unit: at(home), post: at(post), postQ: post.q, postR: post.r, expect: g.vantageText(st, spot), count: spots.length };
    }
    return null;
  });
  if (!van) throw new Error('vantage: no setup found');
  // the advisor points at the ambush and a click selects the warrior
  const vanTipRow = await page.evaluate(() => {
    const panel = document.getElementById('advisor-panel');
    if (!panel.open) panel.open = true;
    window.__game.refresh();
    return document.querySelector('#advisor .tip-row.vantage')?.textContent || '';
  });
  if (!vanTipRow.includes('from the woods in an ambush')) throw new Error(`vantage advisor: ${vanTipRow}`);
  await page.click('#advisor .tip-row.vantage');
  const vanSel = await page.evaluate(() => window.__game.selectedId());
  if (!vanSel) throw new Error('vantage advisor: the hint selected nothing');
  await page.evaluate(() => window.scrollTo(0, 0));
  van.post = await page.evaluate(async ({ q, r }) => {
    const rnd = await import('./src/render.js');
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(window.__game.getState()).w;
    const c = rnd.tileCenter(q, r);
    return { x: rect.left + c.x * k, y: rect.top + c.y * k };
  }, { q: van.postQ, r: van.postR });
  await page.mouse.move(van.post.x, van.post.y);
  const vanTip = await page.textContent('#tooltip');
  if (!van.expect.startsWith('🌳 Ambush from the woods: +20 % attack on the Horseman') || !vanTip.includes(van.expect)) {
    throw new Error(`vantage: expected ${van.expect}, tooltip says ${vanTip}`);
  }
  await page.evaluate(() => { document.getElementById('tooltip').style.visibility = 'hidden'; });
  await page.screenshot({ path: 'artifacts/screenshot-vantage.png', clip: { x: Math.max(0, van.post.x - 110), y: Math.max(0, van.post.y - 90), width: 220, height: 180 } });
  await page.evaluate(() => { document.getElementById('tooltip').style.visibility = ''; });

  // hilltop reach: a selected archer next to a hill sees the blue reach badge there; hovering the hill names the
  // shot three tiles away with no blow back
  const hill3 = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    window.__game.newGame(33, { fog: false, happenings: false, seasons: false });
    const st = window.__game.getState();
    st.units = [];
    const hexDist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.q + a.r - b.q - b.r), Math.abs(a.r - b.r));
    const tiles = Object.values(st.tiles);
    const open = (x) => g.isFree(st, x.q, x.r) && !st.cities.some((c) => hexDist(c, x) <= 1) && g.isPassable(st, x.q, x.r) && !x.rivers?.length;
    for (const foeAt of tiles.filter(open)) {
      const hill = tiles.find((x) => hexDist(x, foeAt) === 3 && open(x));
      const home = hill && tiles.find((x) => hexDist(x, hill) === 1 && hexDist(x, foeAt) === 4 && open(x));
      if (!home) continue;
      for (const x of tiles.filter((y) => hexDist(y, foeAt) <= 4 && y.terrain !== 'water' && y.terrain !== 'mountain')) x.terrain = 'plains';
      hill.terrain = 'hills';
      const u = Object.assign(g.spawnUnit(st, 'archer', 0, home.q, home.r), { movesLeft: 2, hasAttacked: false });
      g.spawnUnit(st, 'warrior', 1, foeAt.q, foeAt.r);
      g.drainEvents(st);
      const spot = g.vantageAt(g.vantagePoints(st, u), hill.q, hill.r);
      if (!spot || spot.kind !== 'reach') { st.units = []; continue; }
      window.__game.refresh();
      return { homeQ: home.q, homeR: home.r, hillQ: hill.q, hillR: hill.r, expect: g.vantageText(st, spot) };
    }
    return null;
  });
  if (!hill3) throw new Error('hilltop reach: no setup found');
  await page.evaluate(() => window.scrollTo(0, 0));
  const reachAt = (q, r) => page.evaluate(async ({ q, r }) => {
    const rnd = await import('./src/render.js');
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(window.__game.getState()).w;
    const c = rnd.tileCenter(q, r);
    return { x: rect.left + c.x * k, y: rect.top + c.y * k };
  }, { q, r });
  const reachHome = await reachAt(hill3.homeQ, hill3.homeR);
  await page.mouse.click(reachHome.x, reachHome.y);
  if (!(await page.evaluate(() => window.__game.selectedId()))) throw new Error('hilltop reach: the archer was not selected');
  const reachHill = await reachAt(hill3.hillQ, hill3.hillR);
  await page.mouse.move(reachHill.x, reachHill.y);
  const reachTip = await page.textContent('#tooltip');
  if (!/^🏹 Hilltop reach: shoots the Warrior 3 tiles away \(\+20 %, −\d+ HP, no blow back\)$/.test(hill3.expect) || !reachTip.includes(hill3.expect)) {
    throw new Error(`hilltop reach: expected ${hill3.expect}, tooltip says ${reachTip}`);
  }
  await page.evaluate(() => { document.getElementById('tooltip').style.visibility = 'hidden'; });
  await page.screenshot({ path: 'artifacts/screenshot-reach.png', clip: { x: Math.max(0, reachHill.x - 110), y: Math.max(0, reachHill.y - 90), width: 220, height: 180 } });
  await page.evaluate(() => { document.getElementById('tooltip').style.visibility = ''; });

  // take cover: an archer an enemy warrior could destroy in the open is pointed at the wood in reach; the advisor
  // row selects it, the unit panel names the saving and the tile gets the blue outline
  const cov = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    window.__game.newGame(32, { fog: false, happenings: false, seasons: false });
    const st = window.__game.getState();
    st.units = [];
    const hexDist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
    const tiles = Object.values(st.tiles);
    const open = (x) => g.isFree(st, x.q, x.r) && !st.cities.some((c) => hexDist(c, x) <= 2) && g.isPassable(st, x.q, x.r) && !x.rivers?.length;
    for (const home of tiles.filter((x) => open(x) && x.col >= 2 && x.row >= 2)) {
      const foeAt = tiles.find((x) => hexDist(x, home) === 3 && open(x));
      const wood = foeAt && tiles.find((x) => hexDist(x, home) === 1 && hexDist(x, foeAt) === 3 && open(x));
      if (!wood) continue;
      for (const x of tiles.filter((y) => hexDist(y, home) <= 5 && y.terrain !== 'water' && y.terrain !== 'mountain')) { x.terrain = 'plains'; delete x.road; }
      wood.terrain = 'forest';
      const u = Object.assign(g.spawnUnit(st, 'archer', 0, home.q, home.r), { movesLeft: 2, hasAttacked: false });
      g.spawnUnit(st, 'warrior', 1, foeAt.q, foeAt.r);
      g.drainEvents(st);
      const spot = g.coverSpot(st, u);
      if (!spot || spot.q !== wood.q || spot.r !== wood.r) { st.units = []; continue; }
      window.__game.refresh();
      return { id: u.id, q: wood.q, r: wood.r, expect: g.coverText(spot) };
    }
    return null;
  });
  if (!cov) throw new Error('take cover: no setup found');
  const covRow = await page.evaluate(() => {
    const panel = document.getElementById('advisor-panel');
    if (!panel.open) panel.open = true;
    window.__game.refresh();
    return document.querySelector('#advisor .tip-row.cover')?.textContent || '';
  });
  if (!covRow.includes('can take cover in the forest')) throw new Error(`take cover advisor: ${covRow}`);
  await page.click('#advisor .tip-row.cover');
  const covSel = await page.evaluate(() => window.__game.selectedId());
  if (covSel !== cov.id) throw new Error(`take cover advisor: the hint selected ${covSel}`);
  const covInfo = await page.textContent('#info');
  if (!cov.expect.startsWith('🌲 Take cover in the forest: ') || !covInfo.includes(cov.expect)) {
    throw new Error(`take cover: expected ${cov.expect}, panel says ${covInfo}`);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  const covAt = await page.evaluate(async ({ q, r }) => {
    const rnd = await import('./src/render.js');
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(window.__game.getState()).w;
    const c = rnd.tileCenter(q, r);
    return { x: rect.left + c.x * k, y: rect.top + c.y * k };
  }, cov);
  await page.screenshot({ path: 'artifacts/screenshot-cover.png', clip: { x: Math.max(0, covAt.x - 110), y: Math.max(0, covAt.y - 90), width: 220, height: 180 } });


  // hilltop range: an archer on a hill shows range 3, and hovering an enemy 3 tiles away offers a hilltop shot
  const hill = await page.evaluate(async () => {
    const g = await import('./src/game.js');
    window.__game.newGame(32, { fog: false, happenings: false, seasons: false });
    const st = window.__game.getState();
    st.units = [];
    const hexDist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
    const tiles = Object.values(st.tiles);
    const open = (x) => g.isFree(st, x.q, x.r) && !st.cities.some((c) => hexDist(c, x) <= 2) && g.isPassable(st, x.q, x.r) && !x.rivers?.length;
    for (const home of tiles.filter((x) => open(x) && x.col >= 2 && x.row >= 2)) {
      const foeAt = tiles.find((x) => hexDist(x, home) === 3 && open(x));
      if (!foeAt) continue;
      for (const x of tiles.filter((y) => hexDist(y, home) <= 4 && y.terrain !== 'water' && y.terrain !== 'mountain')) { x.terrain = 'plains'; delete x.road; }
      home.terrain = 'hills';
      const u = Object.assign(g.spawnUnit(st, 'archer', 0, home.q, home.r), { movesLeft: 2, hasAttacked: false });
      g.spawnUnit(st, 'warrior', 1, foeAt.q, foeAt.r);
      g.drainEvents(st);
      window.__game.refresh();
      return { id: u.id, q: home.q, r: home.r, fq: foeAt.q, fr: foeAt.r };
    }
    return null;
  });
  if (!hill) throw new Error('hilltop: no setup found');
  await page.evaluate(() => window.scrollTo(0, 0));
  const hillPts = await page.evaluate(async (h) => {
    const rnd = await import('./src/render.js');
    const rect = document.getElementById('board').getBoundingClientRect();
    const k = rect.width / rnd.canvasSize(window.__game.getState()).w;
    const at = (q, r) => { const c = rnd.tileCenter(q, r); return { x: rect.left + c.x * k, y: rect.top + c.y * k }; };
    return { me: at(h.q, h.r), foe: at(h.fq, h.fr) };
  }, hill);
  await page.mouse.click(hillPts.me.x, hillPts.me.y);
  const hillSel = await page.evaluate(() => window.__game.selectedId());
  if (hillSel !== hill.id) throw new Error(`hilltop: the click selected ${hillSel}`);
  const hillInfo = await page.textContent('#info');
  if (!hillInfo.includes('Range 3 (⛰ hilltop)')) throw new Error(`hilltop: panel says ${hillInfo}`);
  await page.mouse.move(hillPts.foe.x, hillPts.foe.y);
  const hillTip = await page.textContent('#tooltip');
  if (!hillTip.includes('⛰ hilltop shot (range +1)')) throw new Error(`hilltop: tooltip says ${hillTip}`);
  await page.screenshot({ path: 'artifacts/screenshot-hilltop.png', clip: { x: Math.max(0, Math.min(hillPts.me.x, hillPts.foe.x) - 90), y: Math.max(0, Math.min(hillPts.me.y, hillPts.foe.y) - 90), width: Math.abs(hillPts.me.x - hillPts.foe.x) + 180, height: Math.abs(hillPts.me.y - hillPts.foe.y) + 180 } });

  // rename hero: the selected archer gets a hero name, ✎ opens the dialog; a bad name is refused, a good one
  // (typed with letters that are shortcuts – F fortifies, E ends the turn) is taken without triggering them
  const renameSetup = await page.evaluate(() => {
    const st = window.__game.getState();
    const u = st.units.find((x) => x.id === window.__game.selectedId());
    u.name = 'Aldric';
    window.__game.refresh();
    return { id: u.id, turn: st.turn, fortified: !!u.fortified };
  });
  await page.click('#info button[data-rename]');
  if (!(await page.evaluate(() => document.getElementById('rename-dialog').open))) throw new Error('rename: dialog did not open');
  await page.fill('#rename-input', '<b>Bad</b>');
  await page.click('#rename-save');
  const renameBad = await page.textContent('#rename-problem');
  if (!renameBad.includes("letters, digits, spaces, ' and - only")) throw new Error(`rename: bad name gave "${renameBad}"`);
  await page.fill('#rename-input', '');
  await page.type('#rename-input', 'Fearless Edda');
  await page.screenshot({ path: 'artifacts/screenshot-rename.png' });
  await page.keyboard.press('Enter');
  const renamed = await page.evaluate((id) => {
    const st = window.__game.getState();
    const u = st.units.find((x) => x.id === id);
    return { name: u.name, turn: st.turn, fortified: !!u.fortified, open: document.getElementById('rename-dialog').open, info: document.getElementById('info').textContent };
  }, renameSetup.id);
  if (renamed.open || renamed.name !== 'Fearless Edda' || !renamed.info.includes('Fearless Edda')) throw new Error(`rename: ${JSON.stringify(renamed)}`);
  if (renamed.turn !== renameSetup.turn || renamed.fortified !== renameSetup.fortified) throw new Error('rename: typing in the dialog triggered shortcuts');

  // service record: the own unit's panel shows when it joined and its battles
  const service = await page.evaluate(() => document.querySelector('#info .service')?.textContent || '');
  if (!/^📜 (Joined this turn|Since turn \d+ \(\d+ turns?\)) · (no battles yet|\d+ battles?)/.test(service)) throw new Error(`service record: "${service}"`);
  await page.screenshot({ path: 'artifacts/screenshot-service.png' });

  // vengeance: the enemy warrior slew one of our heroes – hovering it shows the mark and the attack bonus
  await page.evaluate((h) => {
    const st = window.__game.getState();
    const foe = st.units.find((x) => x.owner === 1 && x.q === h.fq && x.r === h.fr);
    foe.wanted = { by: 0, left: 2, hero: 'Brenna' };
    window.__game.refresh();
  }, hill);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.mouse.move(hillPts.foe.x, hillPts.foe.y);
  const wantedTip = await page.textContent('#tooltip');
  if (!wantedTip.includes('🎯 vengeance for Brenna +20 %')) throw new Error(`vengeance: attack tooltip says ${wantedTip}`);
  // once the archer has shot, hovering the warrior shows its own tooltip, which names the mark
  await page.evaluate((id) => {
    const u = window.__game.getState().units.find((x) => x.id === id);
    u.hasAttacked = true; u.movesLeft = 0;
    window.__game.refresh();
  }, hill.id);
  await page.mouse.move(hillPts.me.x, hillPts.me.y);
  await page.mouse.move(hillPts.foe.x + 1, hillPts.foe.y + 1);
  const foeTip = await page.textContent('#tooltip');
  if (!foeTip.includes('🎯 Wanted: it slew Brenna – your units strike it +20 % (this turn and next)')) throw new Error(`vengeance: unit tooltip says ${foeTip}`);
  await page.screenshot({ path: 'artifacts/screenshot-vengeance.png', clip: { x: Math.max(0, Math.min(hillPts.me.x, hillPts.foe.x) - 90), y: Math.max(0, Math.min(hillPts.me.y, hillPts.foe.y) - 90), width: Math.abs(hillPts.me.x - hillPts.foe.x) + 180, height: Math.abs(hillPts.me.y - hillPts.foe.y) + 180 } });

  // mentoring: the selected archer, made an Elite, gets a fresh recruit next to it – both panels say who teaches whom
  const mentor = await page.evaluate((id) => {
    const st = window.__game.getState();
    const a = st.units.find((x) => x.id === id);
    a.xp = 7; a.name = a.name || 'Aldric';
    const dirs = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
    const free = dirs.map(([dq, dr]) => ({ q: a.q + dq, r: a.r + dr })).find((p) => {
      const t = st.tiles[`${p.q},${p.r}`];
      return t && ['plains', 'forest', 'hills'].includes(t.terrain) && !st.units.some((u) => u.q === p.q && u.r === p.r) && !st.cities.some((c) => c.q === p.q && c.r === p.r);
    });
    if (!free) return null;
    // a recruit next to it takes away other recruits' place (the pairing picks the nearest promotion)
    for (const u of st.units) if (u.owner === 0 && u.id !== a.id && Math.max(Math.abs(u.q - a.q), Math.abs(u.r - a.r), Math.abs(u.q + u.r - a.q - a.r)) <= 1) u.xp = Math.max(u.xp || 0, 3);
    const id2 = Math.max(...st.units.map((u) => u.id)) + 1;
    st.units.push({ id: id2, type: 'warrior', owner: 0, q: free.q, r: free.r, hp: 10, movesLeft: 0, hasAttacked: true, moved: true, xp: 2 });
    window.__game.refresh();
    return { id2, info: document.querySelector('#info .mentor')?.textContent || '' };
  }, hill.id);
  if (!mentor) throw new Error('mentoring: no free tile next to the archer');
  if (!mentor.info.startsWith('🎓 Teaches the Warrior next to it at the end of your turn (+1 XP)')) throw new Error(`mentoring: panel says "${mentor.info}"`);
  await page.screenshot({ path: 'artifacts/screenshot-mentor.png' });

  // epithets: the selected archer with 4 kills is "the Slayer" in the panel heading and the epithet line
  const epi = await page.evaluate((id) => {
    const a = window.__game.getState().units.find((x) => x.id === id);
    a.kills = 4;
    window.__game.refresh();
    return { head: document.querySelector('#info h3 .epithet')?.textContent || '', line: document.querySelector('#info .epithet-line')?.textContent || '' };
  }, hill.id);
  if (epi.head !== 'the Slayer') throw new Error(`epithet: heading says "${epi.head}"`);
  if (!epi.line.startsWith('🏷 Known as “the Slayer” – earned with 4 kills')) throw new Error(`epithet: panel says "${epi.line}"`);
  await page.screenshot({ path: 'artifacts/screenshot-epithet.png' });

  // end-of-turn forecast: the Elite's lesson for the recruit next to it shows in the line under End turn
  const wrap = await page.evaluate(() => {
    const el = document.getElementById('wrap-up');
    return { hidden: el.hidden, text: el.textContent, title: document.getElementById('end-turn').title };
  });
  if (wrap.hidden || !wrap.text.startsWith('⏭ End of turn: ') || !wrap.text.includes('🎓')) throw new Error(`wrap-up: line says "${wrap.text}" (hidden ${wrap.hidden})`);
  if (!wrap.title.includes('End of turn: ')) throw new Error(`wrap-up: button title "${wrap.title}"`);
  await page.screenshot({ path: 'artifacts/screenshot-wrapup.png' });

  // last look: a 1-HP unit with enemies next to it makes the line warn first; clicking the warning selects it
  const doom = await page.evaluate(() => {
    const st = window.__game.getState();
    const near = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r)) === 1;
    const busyTile = (q, r) => st.units.some((u) => u.q === q && u.r === r) || st.cities.some((c) => c.q === q && c.r === r);
    for (const u of st.units.filter((x) => x.owner === 0)) {
      const free = Object.values(st.tiles).filter((t) => t.terrain !== 'water' && t.terrain !== 'mountains' && near(t, u) && !busyTile(t.q, t.r));
      if (free.length < 2 || st.cities.some((c) => c.q === u.q && c.r === u.r)) continue;
      u.hp = 1;
      let id = Math.max(...st.units.map((x) => x.id));
      for (const t of free.slice(0, 2)) st.units.push({ id: ++id, type: 'warrior', owner: 1, q: t.q, r: t.r, hp: 10, movesLeft: 0, hasAttacked: false, moved: false, xp: 0 });
      window.__game.refresh();
      const btn = document.querySelector('#wrap-up .wrap-danger');
      const text = btn?.textContent || '';
      btn?.click();
      return { id: u.id, text, selected: window.__game.selectedId() };
    }
    return null;
  });
  if (!doom) throw new Error('last look: no own unit with two free tiles next to it');
  if (!doom.text.startsWith('☠ ') || !doom.text.endsWith('could fall next turn')) throw new Error(`last look: warning says "${doom.text}"`);
  if (doom.selected !== doom.id) throw new Error(`last look: clicking selected ${doom.selected}, not ${doom.id}`);
  await page.screenshot({ path: 'artifacts/screenshot-lastlook.png' });

  // open gates: an own city emptied with a visible enemy warrior next to it gets the 🚪 warning; clicking it selects
  // the city and its panel says who could walk in
  const gate = await page.evaluate(() => {
    const st = window.__game.getState();
    const near = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r)) === 1;
    const busyTile = (q, r) => st.units.some((u) => u.q === q && u.r === r) || st.cities.some((c) => c.q === q && c.r === r);
    for (const c of st.cities.filter((x) => x.owner === 0)) {
      const free = Object.values(st.tiles).find((t) => t.terrain !== 'water' && t.terrain !== 'mountains' && near(t, c) && !busyTile(t.q, t.r));
      if (!free) continue;
      st.units = st.units.filter((u) => !(u.q === c.q && u.r === c.r));
      const id = Math.max(...st.units.map((x) => x.id)) + 1;
      st.units.push({ id, type: 'warrior', owner: 1, q: free.q, r: free.r, hp: 10, movesLeft: 0, hasAttacked: false, moved: false, xp: 0 });
      window.__game.refresh();
      const btn = document.querySelector('#wrap-up .wrap-open');
      const text = btn?.textContent || '';
      btn?.click();
      return { id: c.id, name: c.name, text, selected: window.__game.selectedCityId(), panel: document.querySelector('#info .open-gate')?.textContent || '' };
    }
    return null;
  });
  if (!gate) throw new Error('open gates: no own city with a free tile next to it');
  if (!gate.text.startsWith('🚪 ') || !gate.text.includes(gate.name) || !gate.text.endsWith('could be taken next turn')) throw new Error(`open gates: warning says "${gate.text}"`);
  if (gate.selected !== gate.id) throw new Error(`open gates: clicking selected city ${gate.selected}, not ${gate.id}`);
  if (!gate.panel.startsWith(`🚪 Nobody guards ${gate.name} once your turn ends – an enemy Warrior 1 tile away`)) throw new Error(`open gates: panel says "${gate.panel}"`);
  await page.screenshot({ path: 'artifacts/screenshot-opengate.png' });

  // spare gold: with gold for a recruit the ⚑ part names the open city first, the city panel says a recruit would
  // close the gate, and a click selects a city that can still recruit
  const spare = await page.evaluate((gateId) => {
    const st = window.__game.getState();
    st.gold[0] = 60;
    window.__game.refresh();
    const btn = document.querySelector('#wrap-up .wrap-spare');
    const text = btn?.textContent || '';
    const panel = document.querySelector('#info .open-gate')?.textContent || '';
    btn?.click();
    const sel = st.cities.find((c) => c.id === window.__game.selectedCityId());
    const empty = sel && sel.owner === 0 && !st.units.some((u) => u.q === sel.q && u.r === sel.r);
    window.__game.refresh();
    return { text, panel, empty, gateId };
  }, gate.id);
  if (!spare.text.startsWith(`⚑ 60 gold unspent – `) || !spare.text.includes(gate.name)) throw new Error(`spare gold: line says "${spare.text}"`);
  if (!spare.panel.endsWith('Recruiting a unit here would close the gate.')) throw new Error(`spare gold: gate panel says "${spare.panel}"`);
  if (!spare.empty) throw new Error('spare gold: the click did not select an own empty city');
  await page.screenshot({ path: 'artifacts/screenshot-sparegold.png' });

  // sure kills left: a 1-HP enemy warrior two tiles from an own unit that can still act gets the 🗡 part; a click
  // selects a unit with the kill, its panel names the target, and a tile to move to first is outlined
  const kill = await page.evaluate(() => {
    const st = window.__game.getState();
    const dist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
    const open = (t) => t && ['plains', 'forest', 'hills'].includes(t.terrain) && !st.units.some((u) => u.q === t.q && u.r === t.r) && !st.cities.some((c) => c.q === t.q && c.r === t.r);
    // melee units first, so the strike needs a move and the tile gets marked
    const own = st.units.filter((x) => x.owner === 0 && x.type !== 'catapult' && x.type !== 'scout')
      .sort((a, b) => (a.type === 'archer') - (b.type === 'archer'));
    for (const u of own) {
      const far = Object.values(st.tiles).find((t) => dist(t, u) === 2 && open(t)
        && Object.values(st.tiles).some((m) => dist(m, u) === 1 && dist(m, t) === 1 && open(m)));
      if (!far) continue;
      Object.assign(u, { hp: 10, movesLeft: 2, hasAttacked: false, moved: false });
      delete u.fortified; delete u.sentry; delete u.marched; delete u.overwatch;
      const id = Math.max(...st.units.map((x) => x.id)) + 1;
      st.units.push({ id, type: 'warrior', owner: 1, q: far.q, r: far.r, hp: 1, movesLeft: 0, hasAttacked: false, moved: false, xp: 0 });
      window.__game.refresh();
      const btn = document.querySelector('#wrap-up .wrap-kill');
      const text = btn?.textContent || '';
      btn?.click();
      return { text, selected: window.__game.selectedId(), line: document.querySelector('#info .kill')?.textContent || '', at: { q: far.q, r: far.r } };
    }
    return null;
  });
  if (!kill) throw new Error('sure kills: no own unit with a free tile two steps away');
  if (!kill.text.startsWith('🗡 ') || !kill.text.endsWith('could still be destroyed')) throw new Error(`sure kills: line says "${kill.text}"`);
  if (kill.selected === null || kill.selected === undefined) throw new Error('sure kills: the click selected no unit');
  if (!kill.line.startsWith('🗡 Sure kill: it can destroy the enemy ')) throw new Error(`sure kills: panel says "${kill.line}"`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: 'artifacts/screenshot-surekill.png' });

  if (errors.length) throw new Error(errors.join('\n'));
  console.log(`SMOKE OK – turn ${turn}, screenshots in artifacts/`);
} catch (e) {
  failed = true;
  console.error('SMOKE FAIL:', e.message);
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
