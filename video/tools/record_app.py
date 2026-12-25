"""Record the Dent app flow frame-perfect at 30 fps (virtual clock + per-frame screenshots).

The page's JS clock (rAF, timers, performance.now) is faked with Playwright's clock and stepped
1/30 s per captured frame; CSS animations are paused and seeked to the same virtual time. So the
output is smooth 30 fps however slow the machine renders. A visible touch cursor is drawn into
the page, so taps are filmed, not added later.

Usage:  python tools/record_app.py wide|phone
Writes  assets/app/<take>.mp4  and  assets/app/<take>.events.json (marker -> seconds in the mp4).
Needs   the app at http://localhost:5250 and a full ffmpeg (libx264) on PATH.
"""
import base64, io, json, os, shutil, subprocess, sys, time
from PIL import Image
from playwright.sync_api import sync_playwright

TAKE = sys.argv[1] if len(sys.argv) > 1 else "wide"
VW, VH, DSF = (1280, 720, 2) if TAKE == "wide" else (430, 932, 2)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "app")
FR = os.path.join(ROOT, "renders", "_frames_" + TAKE)
shutil.rmtree(FR, ignore_errors=True)
os.makedirs(FR)
os.makedirs(OUT, exist_ok=True)
FPS = 30
STEP = 1000 / FPS

CURSOR_JS = r"""
(() => {
  const c = document.createElement('div');
  c.id = '__cur';
  c.style.cssText = 'position:fixed;left:0;top:0;width:52px;height:52px;margin:-26px 0 0 -26px;border-radius:50%;' +
    'background:rgba(14,17,22,.42);border:4px solid #fff;box-shadow:0 2px 10px rgba(0,0,0,.35);' +
    'pointer-events:none;z-index:2147483647;opacity:0;transition:none';
  document.documentElement.appendChild(c);
  window.__curState = {x: -100, y: -100, o: 0, s: 1, rings: []};
  window.__drawCur = (now) => {
    const st = window.__curState;
    c.style.transform = `translate(${st.x}px,${st.y}px) scale(${st.s})`;
    c.style.opacity = st.o;
    st.rings = st.rings.filter(r => {
      const k = (now - r.t0) / 520;
      if (k >= 1) { r.el.remove(); return false; }
      const e = 1 - Math.pow(1 - k, 3);
      r.el.style.transform = `translate(${r.x}px,${r.y}px) scale(${0.4 + e * 1.9})`;
      r.el.style.opacity = (1 - k) * 0.9;
      return true;
    });
  };
  window.__ring = (x, y, now) => {
    const r = document.createElement('div');
    r.style.cssText = 'position:fixed;left:0;top:0;width:60px;height:60px;margin:-30px 0 0 -30px;border-radius:50%;' +
      'border:4px solid #fff;box-shadow:0 0 0 2px rgba(14,17,22,.35);pointer-events:none;z-index:2147483646';
    document.documentElement.appendChild(r);
    window.__curState.rings.push({el: r, x, y, t0: now});
  };
  // CSS animations/transitions follow the virtual clock too
  window.__vt = (now) => {
    for (const a of document.getAnimations()) {
      if (a.__s === undefined) { a.__s = now; a.pause(); }
      try { a.currentTime = now - a.__s; } catch (e) {}
    }
  };
})();
"""

events = []
APP_SLOW = 4   # the app's own ?slow=4 mode (3D, replays, CSS at quarter speed)
S_SHIM = 0.5   # plus this page-clock shim on top
S = S_SHIM / APP_SLOW  # total slow-down: frames are re-timed by this afterwards
TIMESHIM = """
(() => {
  const S = %s;
  const pn = performance.now.bind(performance), p0 = pn();
  performance.now = () => p0 + (pn() - p0) * S;
  const dn = Date.now, d0 = dn();
  Date.now = () => d0 + (dn() - d0) * S;
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = cb => raf(() => cb(performance.now()));
  const st = window.setTimeout, si = window.setInterval;
  window.setTimeout = (f, d, ...a) => st(f, (d || 0) / S, ...a);
  window.setInterval = (f, d, ...a) => si(f, (d || 0) / S, ...a);
})();
""" % S_SHIM
frames, t0 = [], [None]


def ct():  # content seconds since recording start
    return (time.time() - t0[0]) * S


def mark(name, **kw):
    events.append({"t_real": time.time(), "name": name, **kw})
    print(f"{ct():7.2f}s  {name} {kw if kw else ''}", flush=True)


try:
    with sync_playwright() as p:
        b = p.chromium.launch(headless=False, args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist",
                                                     "--disable-renderer-backgrounding", "--disable-background-timer-throttling",
                                                     "--disable-backgrounding-occluded-windows", "--window-position=0,0"])
        ctx = b.new_context(viewport={"width": VW, "height": VH}, device_scale_factor=DSF)
        ctx.add_init_script(TIMESHIM)
        page = ctx.new_page()
        cdp = ctx.new_cdp_session(page)

        def on_frame(ev):
            if t0[0] is not None:
                frames.append((ev["metadata"]["timestamp"], ev["data"]))
            try:
                cdp.send("Page.screencastFrameAck", {"sessionId": ev["sessionId"]})
            except Exception:
                pass

        cdp.on("Page.screencastFrame", on_frame)
        page.goto(f"http://localhost:5250/?slow={APP_SLOW}")
        page.wait_for_selector("#load.gone", state="attached", timeout=120000)
        cdp.send("Animation.enable")
        cdp.send("Animation.setPlaybackRate", {"playbackRate": S_SHIM})
        page.evaluate(CURSOR_JS)
        page.evaluate("""() => { const st = document.createElement('style'); st.textContent =
          '@keyframes __rg{from{transform:scale(.4);opacity:.95}to{transform:scale(2.3);opacity:0}}'; document.head.appendChild(st);
          window.__ring = (x, y) => { const r = document.createElement('div'); r.style.cssText = 'position:fixed;left:' + (x - 30) + 'px;top:' + (y - 30) + 'px;width:60px;height:60px;border-radius:50%;border:4px solid #fff;box-shadow:0 0 0 2px rgba(14,17,22,.35);pointer-events:none;z-index:2147483646;animation:__rg .52s cubic-bezier(.2,.8,.2,1) forwards'; document.documentElement.appendChild(r); setTimeout(() => r.remove(), 700); };
          window.__drawCur = () => { const st = window.__curState, c = document.getElementById('__cur'); c.style.transform = `translate(${st.x}px,${st.y}px) scale(${st.s})`; c.style.opacity = st.o; };
        }""")
        page.wait_for_timeout(300)
        cdp.send("Page.startScreencast", {"format": "jpeg", "quality": 92, "maxWidth": VW * DSF, "maxHeight": VH * DSF, "everyNthFrame": 1})
        t0[0] = time.time()

        def hold(sec):
            page.wait_for_timeout(sec * 1000 / S)

        cur = {"x": VW * 0.5, "y": VH * 1.15}

        def setcur(x, y, o=1, s=1):
            cur["x"], cur["y"] = x, y
            page.evaluate("a => { Object.assign(window.__curState, a); window.__drawCur(); }", {"x": x, "y": y, "o": o, "s": s})

        def glide(x, y, sec=0.7):
            x0, y0 = cur["x"], cur["y"]
            a = time.time()
            while True:
                t = min(1, (time.time() - a) * S / sec)
                e = t * t * (3 - 2 * t)
                xx, yy = x0 + (x - x0) * e, y0 + (y - y0) * e - 40 * (4 * t * (1 - t))
                page.mouse.move(xx, yy)
                setcur(xx, yy)
                if t >= 1:
                    break

        def tap(x, y, name, travel=0.7):
            glide(x, y, travel)
            hold(0.15)
            setcur(x, y, 1, 0.82)
            hold(0.07)
            mark(name, x=round(x / VW, 4), y=round(y / VH, 4))
            page.mouse.click(x, y)
            page.evaluate("a => window.__ring(a[0], a[1])", [x, y])
            setcur(x, y, 1, 1)

        def tap_el(sel, name, nth=0, travel=0.7):
            bb = page.locator(sel).nth(nth).bounding_box()
            tap(bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] / 2, name, travel)

        def wait_for(sel, limit=60):
            page.wait_for_selector(sel, state="attached", timeout=limit * 1000 / S)

        def find_color(rgb, tol=60, x0=0.36):
            """centroid of car-coloured pixels right of the panel (CSS px)."""
            img = Image.open(io.BytesIO(page.screenshot(type="jpeg"))).convert("RGB")
            w, h = img.size
            sm = img.resize((w // 8, h // 8))
            pts = [(x, y) for y in range(sm.size[1]) for x in range(int(sm.size[0] * x0), sm.size[0])
                   if sum(abs(a - b) for a, b in zip(sm.getpixel((x, y)), rgb)) < tol]
            if not pts:
                return None
            return (sum(p[0] for p in pts) / len(pts) * 8 / DSF, sum(p[1] for p in pts) / len(pts) * 8 / DSF, len(pts))

        RED, AMB = (215, 35, 30), (235, 170, 10)
        wide = TAKE == "wide"
        mark("intro")
        hold(6.5)
        tap_el(".go", "go_dent", travel=0.9)
        hold(1.6)
        c = find_color(RED, x0=0.36 if wide else 0)
        print("red car", c)
        ax, ay = (c[0] + 30, c[1]) if c else (VW * 0.7, VH * 0.42)
        tap(ax, ay, "dent_a1")
        hold(1.4)
        tap(ax + 4, ay + 3, "dent_a2", travel=0.3)
        hold(1.6)
        tap_el(".go", "go_car_b")
        hold(1.6)
        c = find_color(AMB, x0=0.36 if wide else 0)
        print("yellow car", c)
        bx, by = (c[0] - 20, c[1]) if c else (VW * 0.72, VH * 0.4)
        tap(bx, by, "dent_b1")
        hold(1.6)
        tap_el(".go", "go_shots")
        wait_for(".shots button")
        mark("shots_ready")
        hold(1.8)
        tap_el(".shots button", "pick_shot", nth=1, travel=0.8)
        hold(1.6)
        mark("place")
        c = find_color(AMB, x0=0.36 if wide else 0)
        print("yellow car on place", c)
        if c:
            glide(c[0], c[1], 0.7)
            hold(0.2)
            mark("drag_start")
            setcur(c[0], c[1], 1, 0.82)
            page.mouse.down()
            hold(0.1)
            dx, dy = (-70, 26) if wide else (-40, 30)
            a = time.time()
            while True:
                t = min(1, (time.time() - a) * S / 0.8)
                e = t * t * (3 - 2 * t)
                xx, yy = c[0] + dx * e, c[1] + dy * e
                page.mouse.move(xx, yy)
                setcur(xx, yy, 1, 0.82)
                if t >= 1:
                    break
            page.mouse.up()
            setcur(xx, yy, 1, 1)
            mark("drag_end")
            hold(1.0)
        # the payoff uses the app's built-in example crash: decisive verdict
        tap_el("#home", "go_home", travel=0.8)
        wait_for("#new")
        if page.locator("#on").count():
            # home keeps the crash ("Carry on"); clear it, then home again for "Try an example"
            hold(0.6)
            tap_el("#new", "new_crash", travel=0.6)
            hold(1.0)
            tap_el("#home", "go_home2", travel=0.8)
        wait_for("#ex")
        hold(2.2)
        mark("intro2")
        tap_el("#ex", "go_example", travel=0.8)
        wait_for(".who button")
        mark("claim_ready")
        hold(2.6)
        tap_el(".who button", "who_red", nth=0)
        mark("search")
        hold(0.25)
        setcur(cur["x"], cur["y"] + 60, 0)
        wait_for(".stamp", 180)
        mark("stamp")
        hold(2.2)
        if not page.locator(".stamp.no").count() and page.locator("#other").count():
            # the decisive verdict is the other driver's claim: show that one
            tap_el("#other", "check_other")
            hold(0.3)
            setcur(cur["x"], cur["y"] + 60, 0)
            wait_for(".stamp.no", 120)
            mark("stamp")
        hold(3.0)
        if page.locator("#why").count():
            tap_el("#why", "why")
            hold(0.3)
            setcur(cur["x"], cur["y"] + 60, 0)
            hold(3.0)
        hold(7)
        mark("end")
        b.close()
except Exception as ex:  # a crashed page still leaves usable frames
    print("recording stopped early:", type(ex).__name__, flush=True)

frames.sort(key=lambda f: f[0])
base = frames[0][0]
lst = []
for i, (ts, data) in enumerate(frames):
    fn = os.path.join(FR, f"{i:05d}.jpg").replace(os.sep, "/")
    with open(fn, "wb") as fh:
        fh.write(base64.b64decode(data))
    nxt = frames[i + 1][0] if i + 1 < len(frames) else ts + 0.4
    lst.append(f"file '{fn}'\nduration {max(nxt - ts, 0.001) * S:.5f}")
lst.append(f"file '{fn}'")
with open(os.path.join(FR, "list.txt"), "w") as fh:
    fh.write("\n".join(lst))
for e in events:
    e["t"] = round((e.pop("t_real") - base) * S, 3)
with open(os.path.join(OUT, f"{TAKE}.events.json"), "w") as fh:
    json.dump({"take": TAKE, "w": VW * DSF, "h": VH * DSF, "fps": 30, "frames": len(frames), "events": events}, fh, indent=1)
out = os.path.join(OUT, f"{TAKE}.mp4")
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", os.path.join(FR, "list.txt"),
                "-vf", f"fps=30,scale={VW * DSF}:{VH * DSF}:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-crf", "15", "-preset", "medium", "-g", "15",
                "-movflags", "+faststart", out], check=True)
print("wrote", out, len(frames), "frames")
