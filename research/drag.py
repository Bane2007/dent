from playwright.sync_api import sync_playwright
import io;from PIL import Image
def find(im):
    px=[(x,y) for x in range(0,1280,3) for y in range(60,480,3) if (lambda c:c[0]>120 and c[0]>2.2*c[1] and c[0]>2.2*c[2])(im.getpixel((x,y)))];return (sum(a for a,_ in px)//len(px),sum(c for _,c in px)//len(px))
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=d3d11']);g=b.new_page(viewport={'width':1280,'height':760});g.on('pageerror',lambda e:print('ERR',e));g.goto('http://localhost:5230');g.wait_for_selector('.go');g.click('.go');g.wait_for_timeout(1300)
    g.mouse.click(896,319);g.wait_for_timeout(200);g.click('.go');g.wait_for_timeout(1200);g.mouse.click(460,250);g.wait_for_timeout(200);g.click('.go');g.wait_for_selector('.shots canvas');g.click('.shots button');g.wait_for_selector('#lie');g.wait_for_timeout(2000)
    S=lambda:Image.open(io.BytesIO(g.screenshot())).convert('RGB');a=find(S());g.mouse.move(*a);g.mouse.down();g.mouse.move(a[0]+90,a[1]+30,steps=8);c=find(S());g.mouse.up();print('move',a,'->',c)
    g.click('#lie button >> nth=1');g.click('#road button >> nth=1');print('chips',g.locator('[aria-pressed=true]').all_inner_texts());g.click('.go');g.click('.who button >> nth=0');g.wait_for_selector('#other',timeout=40000);print(g.locator('h1').inner_text());b.close()
