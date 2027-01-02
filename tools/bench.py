"""Measures real frame times on a GPU machine.

On Google Colab, from your own terminal:  colab run --gpu T4 tools/bench.py
On a Linux PC that has Chrome:            CHROME=/usr/bin/google-chrome python3 tools/bench.py

Choose what to measure: SCENES="0:marine:look 2:apache:fight" (battle number, kit, look or fight) QUALITY="high medium" SECONDS_PER_SCENE=8.
light_ms in each line: the drawing time with all the light on, then with its dear parts taken off one after another (see less() in light.js).

Prints one line per scene and quality setting. It sends nothing anywhere.
"""
import base64, functools, http.server, json, os, re, subprocess, sys, threading

REPO = os.environ.get("REPO", "https://github.com/jonathanjie/wrong-century")
CHROME = os.environ.get("CHROME")
OUT = os.environ.get("OUT", "/tmp/wc-bench")  # pictures of each scene
os.makedirs(OUT, exist_ok=True)
SECONDS = float(os.environ.get("SECONDS_PER_SCENE", "6"))


def sh(cmd, check=True):
    r = subprocess.run(cmd, shell=True, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    if check and r.returncode:
        sys.exit(f"Failed: {cmd}\n{r.stdout[-2000:]}")
    return r.stdout


try:
    import playwright  # noqa: F401
except ImportError:
    print("Installing Playwright")
    sh(f"{sys.executable} -m pip install -q playwright")
if not CHROME:  # a fresh Colab machine: graphics driver libraries that match its GPU, then Chrome
    smi = sh("nvidia-smi --query-gpu=name,driver_version --format=csv,noheader", check=False).strip()
    print("GPU:", smi or "none found")
    m = re.search(r"(\d+)\.\d+", smi)
    sh("apt-get update -qq", check=False)
    if m:
        out = sh(f"apt-get install -y -qq libvulkan1 vulkan-tools libnvidia-gl-{m[1]}", check=False)
        print("Vulkan:", (re.findall(r"deviceName\s*=\s*(.+)", sh("vulkaninfo --summary", check=False)) or ["not available"])[0])
    print("Installing Chrome")
    sh(f"{sys.executable} -m playwright install --with-deps chromium")

root = REPO
if REPO.startswith("http"):
    root = "/tmp/wrong-century"
    sh(f"rm -rf {root} && git clone -q --depth 1 {REPO} {root}")


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=root))
threading.Thread(target=srv.serve_forever, daemon=True).start()

SCENE = """async ([battle,kit,q,secs,what])=>{
  gfx=q; resize(); kitId=kit; choose(BATTLES[battle]); while(seen<pend) await new Promise(r=>setTimeout(r,50)); deploy();
  if(kit==='tank'&&typeof ABRAMS!=='undefined'){ const w=performance.now(); while(!ABRAMS.ready&&performance.now()-w<40000){ update(1/60); await new Promise(r=>setTimeout(r,60)); } }
  const gl=renderer.getContext(),px=new Uint8Array(4),sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
  const near=men.filter(s=>s.side===1&&s.u!=='cannon').slice(0,60);
  const place=()=>near.forEach((s,i)=>{ if(s.st==='dead') return; s.st='adv'; s.w=null; s.nv=9; s.x=P.x+(i%12-5.5)*1.3; s.z=P.z+9+(i/12|0)*1.5; });
  place(); P.yaw=0; P.pitch=-.08; for(let i=0;i<8;i++){ update(1/60); draw(); } sync(); await new Promise(r=>setTimeout(r,800));
  const js=[],all=[],T0=performance.now(); let n=0,most=0;
  while(performance.now()-T0<secs*1000&&n<secs*120){ P.hp=K.hp; P.alive=true;
    if(what==='fight'&&n%45===20) burst(P.x+(n%3-1)*3,H(P.x,P.z+10)+.3,P.z+10,4.3);
    const a=performance.now(); update(1/60); const b=performance.now(); draw(); sync(); const c=performance.now(); js.push(b-a); all.push(c-a); n++;
    if(typeof RAG!=='undefined') most=Math.max(most,RAG.live.length); if(n%10===0) await new Promise(r=>setTimeout(r)); }
  update(1/60); draw(); const c=document.createElement('canvas'); c.width=64; c.height=36; const g=c.getContext('2d'); g.drawImage(renderer.domElement,0,0,64,36); const d=g.getImageData(0,0,64,36).data; let lum=0; for(let i=0;i<d.length;i+=4) lum+=d[i]+d[i+1]+d[i+2];
  const pic=renderer.domElement.toDataURL('image/jpeg',.85); renderer.info.autoReset=false; renderer.info.reset(); draw(); const calls=renderer.info.render.calls,tris=renderer.info.render.triangles; renderer.info.autoReset=true;
  const s=(v,p)=>{ const o=[...v].sort((x,y)=>x-y); return +o[Math.min(o.length-1,o.length*p|0)].toFixed(1); };
  const light=[]; if(typeof LIGHT!=='undefined'){ do{ const v=[]; for(let i=0;i<45;i++){ const a=performance.now(); draw(); sync(); v.push(performance.now()-a); } light.push(s(v.slice(5),.5)); }while(LIGHT.less()); LIGHT.level(gfx); }
  return {light_ms:light,load_light_ms:typeof LIGHT==='undefined'?0:Math.round(LIGHT.ms),frames:n,fps:Math.round(1000/s(all,.5)),median_ms:s(all,.5),p95_ms:s(all,.95),worst_ms:s(all,1),code_ms:s(js,.5),code_p95:s(js,.95),ragdolls:most,soldiers:men.length,calls,mtris:+(tris/1e6).toFixed(1),lum:Math.round(lum/6912),pic}; }"""

from playwright.sync_api import sync_playwright  # noqa: E402

def main():
    with sync_playwright() as pw:
        base = ["--no-sandbox", "--ignore-gpu-blocklist", "--disable-gpu-vsync"]
        routes = [os.environ["CHROME_ARGS"].split()] if "CHROME_ARGS" in os.environ else [["--use-gl=angle", "--use-angle=gl-egl"], ["--use-angle=vulkan", "--enable-features=Vulkan", "--disable-vulkan-surface"]]
        opts = {"executable_path": CHROME} if CHROME else {"channel": "chromium"}
        for i, route in enumerate(routes):  # OpenGL first: on Colab's T4, Chrome's Vulkan route fails in the driver and draws only black
            b = pw.chromium.launch(args=base + route, **opts)
            page = b.new_page(viewport={"width": 1920, "height": 1080})
            soft = page.evaluate("()=>{ const g=document.createElement('canvas').getContext('webgl2'),e=g&&g.getExtension('WEBGL_debug_renderer_info'); return !e||/swiftshader|llvmpipe/i.test(g.getParameter(e.UNMASKED_RENDERER_WEBGL)); }")
            if not soft or i == len(routes) - 1:
                break
            b.close()
        page.set_default_timeout(120000)
        page.on("pageerror", lambda e: print("PAGE ERROR", e))
        page.add_init_script("window.__manual=1;window.__noauto=1")
        page.goto(f"http://127.0.0.1:{srv.server_port}/")
        page.wait_for_function("typeof seen!=='undefined'&&seen>=pend")
        try:
            page.wait_for_function("typeof RAG==='undefined'||RAG.world", timeout=20000)
        except Exception:
            print("Ragdoll physics did not load")
        gpu = page.evaluate("()=>{ const g=renderer.getContext(),e=g.getExtension('WEBGL_debug_renderer_info'); return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):'unknown'; }")
        print("Drawing with:", gpu)
        if re.search("swiftshader|llvmpipe", gpu, re.I):
            print("WARNING: this is software drawing, so the numbers below say nothing about a real GPU")
        scenes = [("thermopylae", "marine", "look", "Thermopylae, crowd"), ("thermopylae", "marine", "fight", "Thermopylae, blasts"), ("borodino", "marine", "fight", "Borodino, blasts"), ("cannae", "apache", "fight", "Cannae, Apache"),
                  ("constantinople", "marine", "fight", "Constantinople, blasts"), ("bunkerhill", "marine", "fight", "Bunker Hill, blasts"), ("fredericksburg", "marine", "fight", "Fredericksburg, blasts"), ("shiroyama", "tank", "fight", "Shiroyama, tank")]
        if "SCENES" in os.environ:  # for example SCENES="hastings:tank:look cannae:marine:fight"
            scenes = [(b, k, w, f"{b}, {k} {w}") for b, k, w in (s.split(":") for s in os.environ["SCENES"].split())]
        for battle, kit, what, name in scenes:
            battle = page.evaluate("id=>BATTLES.findIndex(b=>(b.id||b.name)===id)", battle)
            if battle < 0:
                continue
            for q in os.environ.get("QUALITY", "high medium low").split():
                r = page.evaluate(SCENE, [battle, kit, q, SECONDS, what])
                with open(os.path.join(OUT, f"{name.replace(', ', '-').lower()}-{q}.jpg"), "wb") as f:
                    f.write(base64.b64decode(r.pop("pic").split(",")[1]))
                if r.pop("lum") < 3:
                    print(f"{name:22}{q:8} drew a black picture, so there is nothing to measure", flush=True)
                    continue
                print(f"{name:22}{q:8}", json.dumps(r), flush=True)
        b.close()


# Colab runs scripts inside a notebook, where Playwright only works on a thread of its own.
err = []
t = threading.Thread(target=lambda: err.extend([e for e in [run()] if e]))


def run():
    try:
        main()
    except Exception as e:
        return e


t.start()
t.join()
if err:
    print("Stopped early:", str(err[0])[:1500])
print("Done. Paste everything above back into the chat.")
