import sys,time
from playwright.sync_api import sync_playwright
out=sys.argv[1]; w,h=map(int,sys.argv[2].split('x')); tag=sys.argv[3]; T=w<h
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=d3d11','--enable-gpu']);g=b.new_page(viewport={'width':w,'height':h});g.on('pageerror',lambda e:print('ERR',e));g.on('console',lambda m:m.type=='error' and print('CON',m.text[:200]))
    n=[0]
    def s(ms=700):g.wait_for_timeout(ms);n[0]+=1;g.screenshot(path=f'{out}/{tag}{n[0]}.png')
    def hit(x,y):
        a=g.locator('#undo').count();g.mouse.click(w*x,h*y);g.wait_for_timeout(200);g.locator('#undo').count() or print('MISSED CAR',x,y)
    g.goto('http://localhost:5230');g.wait_for_selector('.go',timeout=25000);s(6500);g.click('.go');s(1500)
    P=[(.47,.43),(.5,.36),(.42,.30)] if T else [(.70,.42),(.62,.5),(.42,.12)]
    for q in P:hit(*q)
    s();g.click('.go');g.wait_for_timeout(1300);hit(*((.36,.33) if T else (.36,.33)));g.click('#deep button >> nth=2');s()
    t=time.time();g.click('.go');g.wait_for_selector('.shots canvas',timeout=20000);print(tag,'pictures',round(time.time()-t,1),'s');s(500);g.click('.shots button >> nth=1');g.wait_for_selector('#lie');s(1500)
    if len(sys.argv)>4: g.click('#lie button >> nth=2');s(900)
    g.click('.go');g.wait_for_selector('.who');s(900);t=time.time();g.click('.who button >> nth=1');s(1200);g.wait_for_selector('#other',timeout=60000);print(tag,'answer',round(time.time()-t,1),'s',g.locator('h1').inner_text(),'|',g.locator('.big').inner_text());s(4500);g.click('#other');print(g.locator('h1').inner_text(),'|',g.locator('.fine').inner_text());b.close()
