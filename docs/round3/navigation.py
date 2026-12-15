from playwright.sync_api import sync_playwright
from statistics import median
from time import perf_counter
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium')
 for w in [390,1440]:
  p=b.new_page(viewport=dict(width=w,height=910))
  p.set_default_timeout(3500)
  base='http://localhost:3000'
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
  def home():
   p.goto(base,wait_until='domcontentloaded')
   p.wait_for_selector('.gm')
  home()
  nav='#mobileNav' if w==390 else '#toplinks'
  for selector in [nav+' button','#nav button','#front button']:
   def prepare():
    home()
    if selector.startswith('#nav'):p.locator(nav+' [data-hub=more]').click()
   prepare()
   n=p.locator(selector).count()
   for i in range(n):
    if i:prepare()
    btn=p.locator(selector).nth(i)
    if not btn.is_visible():continue
    name=btn.inner_text().replace('\n',' ')[:35]
    btn.click()
    p.wait_for_timeout(130)
    if not p.evaluate('document.body.scrollWidth<=innerWidth && [...document.querySelectorAll("dialog[open]")].every(x=>x.scrollWidth<=x.clientWidth+2)'):print('overflow',w,name)
    print(w,selector,i,name,errors,flush=True)
  home()
  p.locator('.gm').click()
  p.locator('.office [data-hub=clubs]').click()
  times=[]
  for opt in p.locator('#teamPage option').all()[1:]:
   start=perf_counter()
   p.select_option('#teamPage',opt.get_attribute('value'))
   p.wait_for_selector('#teamBody [data-profile]')
   times.append(round((perf_counter()-start)*1000))
  print('clubs',w,len(times),median(times),max(times),errors,flush=True)
  p.close()
