"""Exercise rapid dialog reopen and browser Back. No server or upstream access."""
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
ORIGIN = 'https://arena.test'


def serve(route):
    url = urlparse(route.request.url)
    if url.hostname != 'arena.test':
        return route.abort()
    if url.path == '/':
        return route.fulfill(path=str(ROOT / 'index.html'))
    if url.path in ('/editorial/court-model.js', '/editorial/court-view.js', '/editorial/court.css'):
        return route.fulfill(path=str(ROOT / url.path[1:]))
    if url.path == '/api/arena/leaders':
        return route.fulfill(json={'categories': []})
    return route.fulfill(status=503, json={})


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path='/usr/bin/chromium')
    for width in (390, 1440):
        page = browser.new_page(viewport={'width': width, 'height': 850}, service_workers='block')
        page.set_default_timeout(5000)
        page.route('**/*', serve)
        page.goto(ORIGIN, wait_until='domcontentloaded')
        page.evaluate("""() => {
          window.launchRank = () => {
            const button = document.createElement('button');
            button.setAttribute('data-51', 'leaders');
            document.body.append(button);
            button.click();
            button.remove();
          };
          launchRank();
        }""")
        page.wait_for_selector('#seasonRanks', state='attached')
        for i in range(40):
            page.evaluate("""async ms => {
              document.querySelector('#center-close').click();
              await new Promise(resolve => setTimeout(resolve, ms));
              launchRank();
            }""", i % 20)
            page.wait_for_timeout(80)
            assert page.evaluate("document.querySelector('#center-dialog').open && history.state.arena === 'center-dialog'"), i
        page.go_back()
        page.wait_for_selector('#center-dialog', state='hidden')
        print(width, 'PASS', flush=True)
        page.close()
    browser.close()
