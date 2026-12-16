from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium')
 for w,lang in [(390,'he'),(1440,'he'),(360,'en'),(768,'he'),(1140,'en')]:
  p=b.new_page(viewport=dict(width=w,height=910),is_mobile=w<768,has_touch=w<768)
  p.set_default_timeout(9500)
  errs=[]
  p.on('pageerror',lambda e:(errs.append(str(e)),print('ERR',e,flush=True)))
  p.add_init_script(f"localStorage.setItem('language','{lang}')")
  if lang=='en':p.add_init_script("localStorage.setItem('theme','light')")
  p.route('**/*',lambda r:r.continue_() if r.request.url.startswith('http://localhost:3000/') else r.abort())
  p.goto('http://localhost:3000',wait_until='domcontentloaded')
  def click(s):p.locator(s).first.click()
  def wait(s):p.locator(s).first.wait_for()
  def shot(k):
   p.wait_for_timeout(150)
   p.screenshot(path=f'{w}-{k}.png')
   print(w,k,errs,flush=True)
   assert not errs
   assert p.evaluate('document.body.scrollWidth<=innerWidth && [...document.querySelectorAll("dialog[open]")].every(x=>x.scrollWidth<=x.clientWidth+2)')
  def close():
   click('#center-close');p.wait_for_timeout(300)
  wait('.gm');shot('home')
  click('.gm');wait('.office');shot('office');click('.officeLinks [data-51=draft]');wait('#draftRows article')
  assert p.locator('#draftRows article').count()==439
  click('[data-year="2027"]');assert p.input_value('#draftSeason')=='2027'
  p.select_option('#draftSeason','2027');p.select_option('#draftRound','1');wait('#draftRows article');shot('draft')
  p.select_option('#draftHolder','Miami Heat');click('.pickScenario summary')
  slots=p.locator('.pickScenario[open] input')
  slots.nth(0).fill('14');slots.nth(1).fill('15')
  assert '2028' in p.locator('.pickScenario[open] output').inner_text()
  close()
  click('.gm');click('.office [data-hub=clubs]');wait('.clubGrid')
  assert p.locator('.clubGrid button').count()==30
  p.select_option('#teamPage','Boston Celtics');wait('#teamBody [data-profile]');shot('club');close()
  click('.gm');click('.menuList [data-51=caps]');wait('#payBody [data-profile]');click('#payBody [data-profile]');wait('.localBio');click('.localBio [data-star]');shot('player');assert p.locator('.payTrend meter').count()>0;close()
  click('.gm');click('.menuList [data-hub=rights]');wait('.rightsGrid article');shot('rights')
  assert p.locator('#inventoryTeam option').count()==30
  click('[data-kind=swap]');wait('.rightsGrid article')
  p.select_option('#inventoryTeam','Atlanta Hawks');wait('.pickScenario summary');click('.pickScenario summary')
  p.locator('.pickScenario[open] input').nth(0).fill('14')
  p.locator('.pickScenario[open] input').nth(1).fill('5')
  assert 'CLE' in p.locator('.pickScenario[open] output').inner_text()
  p.select_option('#inventoryTeam','Golden State Warriors');wait('.rightsGrid article')
  click('[data-insight=history]');p.select_option('#inventoryTeam','Brooklyn Nets');wait('#eventSearch')
  p.fill('#eventSearch','Porter');wait('.eventLog article');shot('history')
  p.route('**/api/engines/status',lambda r:r.fulfill(json=dict(results=True)))
  fixture=[dict(code=c,conference='East',seed=i+7,wins=0,losses=0,criteria=[],best=None) for i,c in enumerate(['BOS','ATL','BKN','CHA'])]
  p.route('**/api/engines/results',lambda r:r.fulfill(json=dict(seeding=dict(standings=fixture),teams=[],observedAt='2026-10-01')))
  click('[data-insight=results]')
  p.select_option('#upper','ATL');p.select_option('#lower','BKN');p.select_option('#lastGame','BOS')
  assert '#8' in p.locator('#qualifiers').inner_text()
  close();click('.gm');click('.menuList [data-51=caps]');wait('#payBody table')
  assert p.locator('#payBody tbody tr').count()==435
  p.select_option('#paySeason','1');wait('#payBody table')
  if w>840:click('[data-club="Boston Celtics"]')
  else:p.select_option('#salaryTeam','Boston Celtics')
  wait('.capMetrics');shot('cap');click('[data-contract]');wait('#contractDetail h3');close()
  click('.gm');click('.menuList [data-51=trade]')
  p.select_option('[data-slot="0"]','Golden State Warriors')
  p.select_option('[data-slot="1"]','Boston Celtics')
  wait('#bench0 [data-deal]');wait('#bench1 [data-deal]')
  p.select_option('[data-sort-roster="0"]','high')
  click('#bench0 [data-deal]');click('#bench1 [data-deal]')
  p.select_option('[data-sort-roster="0"]','picked')
  assert p.locator('#bench0 [data-deal]').count()==1
  p.select_option('[data-sort-roster="0"]','default')
  assert p.locator('[data-destination]').count()==2
  click('[data-unpick]');assert p.locator('[data-destination]').count()==1
  click('#undoDeal');assert p.locator('[data-destination]').count()==2
  click('#redoDeal');assert p.locator('[data-destination]').count()==1
  click('#undoDeal');click('#tradeVerdict .runway summary');wait('#tradeVerdict .runway h4')
  click('#draftTradeControls details:first-child summary')
  click('.verifiedList button');click('.verifiedList button')
  assert p.locator('.dealPick').count()==1
  assert p.locator('.stepien').count()==2
  p.locator('#tradeVerdict').evaluate('el=>el.scrollIntoView()')
  shot('trade');click('[data-remove-pick]');click('#third');p.select_option('[data-slot="2"]','New York Knicks');click('#bench2 [data-deal]')
  assert p.locator('[data-destination]').count()==3
  click('#resetDeal');assert p.locator('[data-destination]').count()==0
  click('#undoDeal');assert p.locator('[data-destination]').count()==3
  close()
  if w<500:
   click('#mobileNav [data-51=news]');wait('#wire .eventLog article');shot('news');close()
   click('#mobileNav [data-tab=games]');wait('.feedNote');shot('games')
   click('#mobileNav [data-tab=injuries]');wait('#list .feedNote');shot('injuries')
  assert not errs
  p.close()
