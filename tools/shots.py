# Renders the OG image, the touch icon and the README pictures. Needs a local server on :8765 at the repo root.
import asyncio
from playwright.async_api import async_playwright
B = 'http://127.0.0.1:8765/'
async def m():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
    async def tool(q, w, h, out, full=False, scale=1):
      pg = await b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=scale)
      await pg.goto(B + 'tools/og.html?' + q); await pg.wait_for_function('window.done'); await pg.wait_for_timeout(300)
      await pg.screenshot(path=out, full_page=full, type='png' if out.endswith('png') else 'jpeg', **({} if out.endswith('png') else {'quality': 88})); await pg.close()
    await tool('m=og', 1200, 630, 'assets/og.png')
    await tool('m=icon', 180, 180, 'assets/apple-touch-icon.png')
    await tool('m=sheet&n=13&c=78&step=11&from=3&w=1600', 1600, 790, 'docs/shapes.jpg')
    async def site(w, h, out, act=None, scale=1):
      pg = await b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=scale)
      await pg.add_init_script("try{localStorage.clear()}catch(e){}")
      await pg.goto(B); await pg.wait_for_timeout(1400)
      if act: await act(pg)
      await pg.screenshot(path=out, type='jpeg', quality=86); await pg.close()
    async def grad(pg):
      await pg.click('[data-dd=colour] .dd-btn'); await pg.click('[data-fill=gradient]'); await pg.click('[data-gp=Aurora]'); await pg.keyboard.press('Escape'); await pg.click('[data-cat=mark]')
      await pg.evaluate("window.scrollTo(0, document.querySelector('.bar').offsetTop)"); await pg.wait_for_timeout(900)
    await site(1440, 900, 'docs/02-colour.jpg', grad)
    async def sheet(pg):
      await pg.click('[data-cat=petal]'); await pg.wait_for_timeout(500)
      await pg.evaluate("window.scrollTo(0, document.querySelector('.bar').offsetTop)")
      await pg.click('.tile[data-id] > button'); await pg.wait_for_timeout(800)
    await site(1440, 900, 'docs/03-detail.jpg', sheet)
    await b.close()
asyncio.run(m())
