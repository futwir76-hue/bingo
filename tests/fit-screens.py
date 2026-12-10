import asyncio, subprocess, time, sys
from playwright.async_api import async_playwright
SIZES = [(360,560,'Claude-app мелкий'),(360,640,'Android мелкий'),(375,667,'iPhone SE'),(360,740,'Android'),(390,844,'iPhone 14'),(412,915,'Pixel'),(430,932,'iPhone Pro Max'),(1280,720,'ПК')]
async def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8765'], cwd='/home/claude/bingo', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1); errors=[]
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
            for n in (4, 2, 1):
              for (w,h,name) in SIZES:
                ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2)
                await ctx.add_init_script(f"localStorage.setItem('bingo75.helpSeen','true');localStorage.setItem('bingo75.cards','{n}')")
                pg = await ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
                await pg.goto('http://localhost:8765/?seed=3&lobby=60'); await pg.wait_for_timeout(300)
                await pg.click('.room >> nth=1'); await pg.wait_for_timeout(300)
                await pg.click('#playBtn'); await pg.wait_for_timeout(2500)
                r = await pg.evaluate('''() => { const c=document.getElementById('cards'); const cr=c.getBoundingClientRect(); const br=document.getElementById('bingoBtn').getBoundingClientRect();
                  return {scroll: document.documentElement.scrollHeight - innerHeight, cell: getComputedStyle(c).getPropertyValue('--cell'), compact: document.getElementById('game').classList.contains('compact'), gapToBtn: Math.round(br.top - cr.bottom), right: Math.round(innerWidth - cr.right), left: Math.round(cr.left)} }''')
                ok = r['scroll'] <= 1 and r['gapToBtn'] >= 0
                print(f"{n} карт. {name:18} {w}x{h}: {'OK ' if ok else 'НЕТ'} клетка {r['cell']:>5} compact={r['compact']!s:5} прокрутка {r['scroll']} до кнопки {r['gapToBtn']}")
                if n == 4 and (w,h) in [(360,640),(390,844),(360,560)]:
                    await pg.screenshot(path=f'/tmp/fit-{n}-{w}x{h}.png')
                await ctx.close()
            await b.close()
    finally: srv.terminate()
    print('errors', errors)
asyncio.run(main())
