"""Draws every battle on a real graphics card and measures it. One file, nothing else needed.

On a Linux PC or server with an NVIDIA card (a T4, say):   python3 bench.py
With a folder instead of a download of the game:           REPO=/path/to/wrong-century python3 bench.py
With your own Chrome:                                      CHROME=/usr/bin/google-chrome python3 bench.py

It tries WebGPU first, in several ways, because Chrome on a server without a screen is particular about its graphics driver, and says
what happened each time. If no way works it measures WebGL 2, which the game falls back to by itself. Everything goes into OUT
(/tmp/wc-bench): a picture of each scene, frames.json with every number, report.txt with the text below. It sends nothing anywhere.

Every picture is waited for before the next one begins, so the times are on the safe side. mtris leaves out the crowd on WebGPU, whose
numbers only the card knows. gpu_ms is missing where the driver gives no times.

Settings: QUALITY="high medium low"  BATTLES="0 3 7" (default: all)  SECONDS_PER_SCENE=5  SIZE=1920x1080  ONLY=webgpu|webgl  ALSO_WEBGL=1
(measure both, for comparison)  REF=branch or tag to download  CHROME_ARGS="..." (your own way of starting Chrome, tried first).
"""
import base64, functools, glob, http.server, json, os, re, shutil, subprocess, sys, threading, time

REPO = os.environ.get("REPO", "https://github.com/jonathanjie/wrong-century")
REF = os.environ.get("REF")
CHROME = os.environ.get("CHROME")
OUT = os.environ.get("OUT", "/tmp/wc-bench")
SECONDS = float(os.environ.get("SECONDS_PER_SCENE", "5"))
W, H = (int(v) for v in os.environ.get("SIZE", "1920x1080").split("x"))
ONLY = os.environ.get("ONLY", "")
os.makedirs(OUT, exist_ok=True)
REPORT = open(os.path.join(OUT, "report.txt"), "w")


def say(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    REPORT.write(s + "\n")
    REPORT.flush()


def sh(cmd, check=True, t=900):
    try:
        r = subprocess.run(cmd, shell=True, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=t)
    except subprocess.TimeoutExpired:
        return "timed out"
    if check and r.returncode:
        sys.exit(f"Failed: {cmd}\n{r.stdout[-2000:]}")
    return r.stdout


def prepare():
    """Driver libraries, a virtual screen and Chrome. Every step may fail without stopping the rest."""
    sudo = "" if os.geteuid() == 0 else "sudo -n "
    try:
        import playwright  # noqa: F401
    except ImportError:
        say("Installing Playwright")
        sh(f"{sys.executable} -m pip install -q playwright")
    smi = sh("nvidia-smi --query-gpu=name,driver_version,memory.total --format=csv,noheader", check=False).strip()
    say("Card:", smi if "," in smi else "nvidia-smi finds none")
    m = re.search(r",\s*(\d+)\.[\d.]+", smi)
    if shutil.which("apt-get") and not os.environ.get("NO_APT"):
        sh(sudo + "apt-get update -qq", check=False)
        sh(sudo + "apt-get install -y -qq libvulkan1 vulkan-tools mesa-vulkan-drivers xvfb libegl1 libgles2", check=False)
        if m and not glob.glob("/usr/lib/x86_64-linux-gnu/libGLX_nvidia.so*") and not glob.glob("/usr/lib64-nvidia/libGLX_nvidia.so*"):
            sh(sudo + f"apt-get install -y -qq libnvidia-gl-{m[1]}-server || {sudo}apt-get install -y -qq libnvidia-gl-{m[1]}", check=False)
    libs = glob.glob("/usr/lib/x86_64-linux-gnu/libGLX_nvidia.so.0") + glob.glob("/usr/lib64-nvidia/libGLX_nvidia.so.0")
    icd = glob.glob("/usr/share/vulkan/icd.d/nvidia*.json") + glob.glob("/etc/vulkan/icd.d/nvidia*.json")
    if libs and not icd:  # the library is there but nothing tells Vulkan about it
        p = os.path.join(OUT, "nvidia_icd.json")
        with open(p, "w") as f:
            json.dump({"file_format_version": "1.0.0", "ICD": {"library_path": libs[0], "api_version": "1.3.0"}}, f)
        icd = [p]
    if icd and m:
        os.environ["VK_ICD_FILENAMES"] = os.environ["VK_DRIVER_FILES"] = icd[0]
    say("Vulkan library:", libs[:1] or "none", " description:", icd[:1] or "none")
    say("Vulkan devices:", re.findall(r"deviceName\s*=\s*(.+)", sh("vulkaninfo --summary", check=False, t=60)) or "none, or vulkaninfo failed")
    if not CHROME:
        say("Installing Chrome")
        sh(f"{sys.executable} -m playwright install --with-deps chromium", check=False)
    if not os.environ.get("DISPLAY") and shutil.which("Xvfb"):
        subprocess.Popen(["Xvfb", ":97", "-screen", "0", f"{W}x{H}x24", "-nolisten", "tcp"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        os.environ["DISPLAY"] = ":97"
        time.sleep(1)


def serve():
    root = REPO
    if REPO.startswith("http"):
        root = "/tmp/wrong-century"
        sh(f"rm -rf {root} && git clone -q --depth 1 {'-b ' + REF if REF else ''} {REPO} {root}")

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=root))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return f"http://localhost:{srv.server_port}/"


BASE = ["--no-sandbox", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit", "--enable-unsafe-webgpu", "--disable-gpu-watchdog", "--enable-dawn-features=allow_unsafe_apis"]
VK = ["--enable-features=Vulkan,VulkanFromANGLE", "--use-vulkan=native"]
# name, headless, how Chrome is started. The first one that draws on the card itself wins.
GPU_WAYS = [
    ("Vulkan, no window surface", True, VK + ["--use-angle=vulkan", "--disable-vulkan-surface"]),
    ("Vulkan for WebGPU only, OpenGL for the page", True, ["--enable-features=Vulkan", "--use-angle=gl-egl", "--use-gl=angle", "--disable-vulkan-surface"]),
    ("Vulkan for WebGPU only, page drawn by the processor", True, ["--enable-features=Vulkan", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-vulkan-surface"]),
    ("Vulkan, graphics in the same process", True, VK + ["--use-angle=vulkan", "--disable-vulkan-surface", "--in-process-gpu"]),
    ("Vulkan on a virtual screen", False, VK + ["--use-angle=vulkan"]),
    ("Vulkan on a virtual screen, OpenGL for the page", False, ["--enable-features=Vulkan", "--use-angle=gl"]),
    ("WebGPU over OpenGL (compatibility)", True, ["--use-angle=gl-egl", "--use-gl=angle", "--use-webgpu-adapter=opengles"]),
]
GL_WAYS = [
    ("OpenGL", True, ["--use-gl=angle", "--use-angle=gl-egl"]),
    ("OpenGL on a virtual screen", False, ["--use-gl=angle", "--use-angle=gl"]),
    ("Vulkan", True, ["--use-angle=vulkan", "--enable-features=Vulkan", "--disable-vulkan-surface"]),
]

# A small drawing with plain WebGPU, without the game: which card, does it draw, can the result be read.
PROBE = """async ()=>{ if(!navigator.gpu) return {bad:'this Chrome has no navigator.gpu here'};
  const a=await navigator.gpu.requestAdapter({powerPreference:'high-performance'}); if(!a) return {bad:'no adapter'}; const i=a.info||{},name=[i.vendor,i.architecture,i.device,i.description].filter(Boolean).join(' ');
  const soft=!!(i.isFallbackAdapter??a.isFallbackAdapter)||/swiftshader|llvmpipe|lavapipe|software/i.test(name),d=await a.requestDevice(); let err=null; d.onuncapturederror=e=>err=e.error.message; let lost=null; d.lost.then(l=>lost=l.message);
  const t=d.createTexture({size:[64,64],format:'rgba8unorm',usage:17}),m=d.createShaderModule({code:'@vertex fn v(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{ return vec4f(f32(i%2)*4.-1.,f32(i/2)*4.-1.,0.,1.); } @fragment fn f()->@location(0) vec4f{ return vec4f(1.,.5,.25,1.); }'}),p=d.createRenderPipeline({layout:'auto',vertex:{module:m},fragment:{module:m,targets:[{format:'rgba8unorm'}]}}),b=d.createBuffer({size:256*64,usage:9}),e=d.createCommandEncoder(),r=e.beginRenderPass({colorAttachments:[{view:t.createView(),loadOp:'clear',storeOp:'store'}]}); r.setPipeline(p); r.draw(3); r.end(); e.copyTextureToBuffer({texture:t},{buffer:b,bytesPerRow:256},[64,64]); d.queue.submit([e.finish()]);
  const ok=await Promise.race([b.mapAsync(1).then(()=>1),new Promise(r=>setTimeout(r,8000))]); if(!ok) return {name,soft,bad:'the card never answered',err,lost}; const q=[...new Uint8Array(b.getMappedRange()).slice(0,4)]; d.destroy();
  return {name,soft,pixel:q,err,bad:q[0]===255&&q[1]>126&&q[1]<129?null:'wrong colours'}; }"""

SCENE = """async ([battle,kit,q,secs,what])=>{
  const G=window.GPU?.errors?GPU:null, // browsers have a GPU of their own in older versions of the game
   wait=ms=>new Promise(r=>setTimeout(r,ms)),dev=G&&G.webgpu?renderer.backend.device:null,gl=dev?null:renderer.getContext?.()||renderer.backend.gl,px=new Uint8Array(4);
  const sync=dev?()=>dev.queue.onSubmittedWorkDone():()=>{ gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px); };
  gfx=q; resize(); kitId=kit; choose(BATTLES[battle]); for(let t=0;seen<pend&&t<600;t++) await wait(50); const t0=performance.now(); deploy(); if(G&&PERF.ready) await PERF.ready(); const start=performance.now()-t0; const fl=document.getElementById('flash'); if(fl) fl.style.display='none';
  const near=men.filter(s=>s.side===1&&s.u!=='cannon').slice(0,60),place=()=>near.forEach((s,i)=>{ if(s.st==='dead') return; s.st='adv'; s.w=null; s.nv=9; s.x=P.x+(i%12-5.5)*1.3; s.z=P.z+9+(i/12|0)*1.5; });
  place(); P.yaw=0; P.pitch=-.08; for(let i=0;i<8;i++){ update(1/60); draw(); await sync(); } await wait(800);
  const js=[],cpu=[],all=[],T0=performance.now(); let n=0,most=0;
  while(performance.now()-T0<secs*1000&&n<secs*200){ P.hp=K.hp; P.alive=true; if(what==='fight'&&n%45===20) burst(P.x+(n%3-1)*3,H(P.x,P.z+10)+.3,P.z+10,4.3);
    const a=performance.now(); update(1/60); const b=performance.now(); draw(); const d=performance.now(); await sync(); const c=performance.now(); js.push(b-a); cpu.push(d-b); all.push(c-a); n++; if(typeof RAG!=='undefined') most=Math.max(most,RAG.live.length); if(n%10===0) await wait(0); }
  const s=(v,p)=>{ const o=[...v].sort((x,y)=>x-y); return +o[Math.min(o.length-1,o.length*p|0)].toFixed(2); };
  let gpuMs=null; try{ if(G?.timing){ const g=[]; await G.timing(); for(let i=0;i<20;i++){ update(1/60); draw(); await sync(); g.push(await G.timing()); } gpuMs=s(g,.5); } }catch(e){ G.errors.push('timing: '+e.message); }
  update(1/60); draw(); const pic=await new Promise(r=>requestAnimationFrame(()=>{ draw(); r(renderer.domElement.toDataURL('image/jpeg',.88)); })); const im=new Image(); im.src=pic; await im.decode(); const c=document.createElement('canvas'); c.width=64; c.height=36; const g=c.getContext('2d'); g.drawImage(im,0,0,64,36); const d=g.getImageData(0,0,64,36).data; let lum=0; for(let i=0;i<d.length;i+=4) lum+=d[i]+d[i+1]+d[i+2];
  const I=renderer.info,tr=I.render.triangles;
  return {frames:n,fps:Math.round(1000/s(all,.5)),median_ms:s(all,.5),p95_ms:s(all,.95),worst_ms:s(all,1),game_ms:s(js,.5),draw_code_ms:s(cpu,.5),gpu_ms:gpuMs||null,start_ms:Math.round(start),ragdolls:most,soldiers:men.length,calls:I.render.drawCalls??I.render.calls,mtris:+(tr/1e6).toFixed(1),lum:Math.round(lum/6912),backend:G?G.backend:'webgl2',lost:G?G.lost:null,errors:G?G.errors.slice(0,5):[],times:all.map(v=>+v.toFixed(2)),pic}; }"""


def main():
    from playwright.sync_api import sync_playwright
    url = serve()
    results = []
    with sync_playwright() as pw:
        mine = [("CHROME_ARGS", "--headful" not in os.environ.get("CHROME_ARGS", ""), os.environ["CHROME_ARGS"].split())] if "CHROME_ARGS" in os.environ else []

        def launch(way):
            opts = {"executable_path": CHROME} if CHROME else {"channel": "chromium"}
            return pw.chromium.launch(args=BASE + way[2], headless=way[1], timeout=60000, **opts)

        def find(kind):
            for way in mine + (GPU_WAYS if kind == "webgpu" else GL_WAYS):
                if not way[1] and not os.environ.get("DISPLAY"):
                    continue
                b = None
                try:
                    b = launch(way)
                    p = b.new_page()
                    p.goto(url + "battles.js")
                    if kind == "webgpu":
                        r = p.evaluate(PROBE)
                        say(f"  {way[0]}: {r.get('name') or ''} {r.get('bad') or 'draws correctly'}{' (software)' if r.get('soft') else ''} {r.get('err') or ''}")
                        ok = not r.get("bad") and not r.get("soft")
                    else:
                        n = p.evaluate("()=>{ const g=document.createElement('canvas').getContext('webgl2'),e=g&&g.getExtension('WEBGL_debug_renderer_info'); return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):'none'; }")
                        say(f"  {way[0]}: {n}")
                        ok = n != "none" and not re.search("swiftshader|llvmpipe", n, re.I)
                    b.close()
                    if ok or os.environ.get("ALLOW_SOFTWARE") and "none" != (r.get("name") if kind == "webgpu" else n):
                        return way
                except Exception as e:
                    say(f"  {way[0]}: Chrome stopped: {str(e).splitlines()[0][:200]}")
                    try:
                        b and b.close()
                    except Exception:
                        pass
            return None

        def page_for(way, kind):
            b = launch(way)
            page = b.new_page(viewport={"width": W, "height": H})
            page.set_default_timeout(180000)
            page.on("pageerror", lambda e: say("PAGE ERROR", str(e)[:600]))
            page.on("console", lambda m: say("PAGE SAYS", m.text[:400]) if m.type == "error" and not re.search("ERR_|Failed to load resource", m.text) else None)
            page.on("response", lambda r: say("MISSING", r.status, r.url[:200]) if r.status >= 400 and "favicon" not in r.url else None)
            page.on("requestfailed", lambda r: say("DID NOT LOAD", r.url[:200], r.failure))
            page.add_init_script(f"window.__manual=1;window.__noauto=1;window.GPU0={{gl:{'true' if kind == 'webgl' else 'false'},trackTimestamp:true}}")
            page.goto(url)
            try:
                page.wait_for_function("window.GPU?.errors?GPU.ready&&seen>=pend:typeof seen!=='undefined'&&seen>=pend")
            except Exception:
                say("The game did not get ready. Its state:", page.evaluate("JSON.stringify({gpu:window.GPU?.errors?{ready:GPU.ready,backend:GPU.backend,errors:GPU.errors,lost:GPU.lost}:'boot.js did not start',pictures:typeof seen==='undefined'?'none asked for':seen+' of '+pend})"))
                raise
            try:
                page.wait_for_function("typeof RAG==='undefined'||RAG.world", timeout=20000)
            except Exception:
                say("Ragdoll physics did not load")
            return b, page

        kinds = [k for k in ("webgpu", "webgl") if not ONLY or k == ONLY]
        for kind in kinds:
            if kind == "webgl" and results and not os.environ.get("ALSO_WEBGL") and not ONLY:
                break
            say("Looking for a way to use", "WebGPU" if kind == "webgpu" else "WebGL 2")
            way = find(kind)
            if not way:
                say("  none of them draws on the card")
                continue
            say("Using:", way[0])
            b, page = page_for(way, kind)
            got = page.evaluate("window.GPU?.errors?GPU.backend:'webgl2'")
            if (got == "webgpu") != (kind == "webgpu"):
                say("The game chose", got, "instead:", page.evaluate("window.GPU?.errors||[]"))
            names = page.evaluate("BATTLES.map(b=>b.id||b.name||'battle')")
            todo = [int(v) for v in os.environ["BATTLES"].split()] if "BATTLES" in os.environ else range(len(names))
            for i in todo:
                for q in os.environ.get("QUALITY", "high medium low").split():
                    for kit, what in [("marine", "look"), ("marine", "fight")] + ([("apache", "fight")] if i == 2 else []):
                        name = f"{names[i]}-{kit}-{what}-{q}-{kind}"
                        try:
                            r = page.evaluate(SCENE, [i, kit, q, SECONDS, what])
                        except Exception as e:
                            say(f"{name}: stopped: {str(e).splitlines()[0][:300]}")
                            try:
                                b.close()
                            except Exception:
                                pass
                            b, page = page_for(way, kind)
                            continue
                        with open(os.path.join(OUT, name + ".jpg"), "wb") as f:
                            f.write(base64.b64decode(r.pop("pic").split(",")[1]))
                        r["scene"] = name
                        results.append(r)
                        with open(os.path.join(OUT, "frames.json"), "w") as f:
                            json.dump(results, f)
                        say(f"{name:44}", "BLACK PICTURE " if r["lum"] < 3 else "", json.dumps({k: v for k, v in r.items() if k not in ("times", "scene") and v not in (None, [])}))
            b.close()


# A notebook runs scripts inside an event loop, where Playwright only works on a thread of its own.
def run():
    try:
        prepare()
        main()
    except Exception as e:
        say("Stopped early:", str(e)[:1500])


t = threading.Thread(target=run)
t.start()
t.join()
say("Done. Pictures and numbers are in", OUT)
