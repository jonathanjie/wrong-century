"""Draws every battle on a real graphics card and measures it.

From a checkout on macOS or Linux, run python3 tools/bench.py.
To compare the same 180 frames on both backends with Chrome installed on a Mac, run
    BATTLES=thermopylae QUALITY=high FRAMES=180 ALSO_WEBGL=1 python3 tools/bench.py

The default is the current checkout. Set REPO to another game folder or a Git URL.
The standalone script downloads the game when no checkout is present. REF selects a remote branch or tag.
CHROME overrides the browser executable. CHROME_ARGS supplies additional arguments to try first.
On Linux servers it tries several driver configurations. It tries WebGPU first, then WebGL 2.
OUT (default /tmp/wc-bench) gets a picture of each scene, frames.json with every number and report.txt.

Every picture is waited for before the next one begins, so the times are on the safe side. mtris leaves out the crowd on WebGPU, whose
numbers only the card knows. gpu_ms is missing where the driver gives no times.

QUALITY="high medium low"  BATTLES="0 3 7" (indices or IDs, default all)  SECONDS_PER_SCENE=5
FRAMES sets a fixed number of simulation steps instead of a duration. SIZE=1920x1080
ONLY=webgpu|webgl selects one backend. ALSO_WEBGL=1 measures both.
SCENES="hastings:tank:look 2:apache:fight" overrides BATTLES for regular runs.
light_ms lists median draw times at the selected lighting level and each cheaper stage.
load_light_ms measures the time spent preparing light for the terrain.

For a 15-minute test on High, run SUSTAIN=1 python3 tools/bench.py.
This uses the Marine at 1280x720. BATTLES and SIZE still apply. GOAL=900 counts play seconds.
SPAN=30 rotates battles every 30 seconds. Deployment time is recorded separately.
In OUT/webgpu or OUT/webgl, play.json records animation frame intervals (late means over 25 ms).
suite.json and hot.json time fixed scenes to GPU completion before and after play, 180 frames
per battle unless FRAMES is set. Thermal state is available on macOS, not a temperature.
"""
import base64, functools, glob, http.server, json, os, re, shlex, shutil, subprocess, sys, tempfile, threading, time
from itertools import cycle
from pathlib import Path

LOCAL = Path(__file__).resolve().parents[1] if "__file__" in globals() else Path.cwd()
REMOTE = "https://github.com/jonathanjie/wrong-century"
REF = os.environ.get("REF")
REPO = os.environ.get("REPO", str(LOCAL) if not REF and (LOCAL / "battles.js").is_file() else REMOTE)
CHROME = os.environ.get("CHROME")
MAC = sys.platform == "darwin"
MAC_CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
if MAC and not CHROME and os.path.isfile(MAC_CHROME):
    CHROME = MAC_CHROME
OUT = os.environ.get("OUT", "/tmp/wc-bench")
SECONDS = float(os.environ.get("SECONDS_PER_SCENE", "5"))
SUSTAIN = os.environ.get("SUSTAIN") == "1"
GOAL = float(os.environ.get("GOAL", "900"))
SPAN = float(os.environ.get("SPAN", "30"))
FRAMES = int(os.environ.get("FRAMES", "180" if SUSTAIN else "0"))
W, H = (int(v) for v in os.environ.get("SIZE", "1280x720" if SUSTAIN else "1920x1080").split("x"))
if SUSTAIN and (GOAL <= 0 or SPAN <= 0 or FRAMES <= 0):
    sys.exit("Sustained play needs positive GOAL, SPAN and FRAMES values.")
ONLY = os.environ.get("ONLY", "")
if ONLY not in ("", "webgpu", "webgl") or FRAMES < 0 or SECONDS <= 0:
    sys.exit("Use ONLY=webgpu or ONLY=webgl and a positive frame count or duration.")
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
        subprocess.run([sys.executable, "-m", "pip", "install", "-q", "playwright"], check=True)
    if MAC:
        if not CHROME:
            subprocess.run([sys.executable, "-m", "playwright", "install", "chromium"], check=True)
        return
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
    checkout = None
    if REPO.startswith("http"):
        checkout = tempfile.TemporaryDirectory(prefix="wc-bench-")
        root = checkout.name
        branch = ["--branch", REF] if REF else []
        subprocess.run(["git", "clone", "-q", "--depth", "1", *branch, REPO, root], check=True)

    class Quiet(http.server.SimpleHTTPRequestHandler):
        protocol_version = "HTTP/1.1"  # reuse connections while boot.js loads all game scripts at once

        def log_message(self, *a):
            pass

    class GameServer(http.server.ThreadingHTTPServer):
        request_queue_size = 128  # older Python versions only queue five pending requests

    srv = GameServer(("127.0.0.1", 0), functools.partial(Quiet, directory=root))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{srv.server_port}/", checkout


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
if MAC:
    BASE = ["--disable-gpu-vsync", "--disable-frame-rate-limit"]
    GPU_WAYS = GL_WAYS = [("Metal", True, ["--use-angle=metal"])]
if SUSTAIN:
    # Preserve real display pacing for requestAnimationFrame. Audio must run during the test.
    BASE = [arg for arg in BASE if arg not in ("--disable-gpu-vsync", "--disable-frame-rate-limit")]
    BASE.append("--autoplay-policy=no-user-gesture-required")

# A small drawing with plain WebGPU, without the game: which card, does it draw, can the result be read.
PROBE = """async ()=>{ if(!navigator.gpu) return {bad:'this Chrome has no navigator.gpu here'};
  const a=await navigator.gpu.requestAdapter({powerPreference:'high-performance'}); if(!a) return {bad:'no adapter'}; const i=a.info||{},name=[i.vendor,i.architecture,i.device,i.description].filter(Boolean).join(' ');
  const soft=!!(i.isFallbackAdapter??a.isFallbackAdapter)||/swiftshader|llvmpipe|lavapipe|software/i.test(name),d=await a.requestDevice(); let err=null; d.onuncapturederror=e=>err=e.error.message; let lost=null; d.lost.then(l=>lost=l.message);
  const t=d.createTexture({size:[64,64],format:'rgba8unorm',usage:17}),m=d.createShaderModule({code:'@vertex fn v(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{ return vec4f(f32(i%2)*4.-1.,f32(i/2)*4.-1.,0.,1.); } @fragment fn f()->@location(0) vec4f{ return vec4f(1.,.5,.25,1.); }'}),p=d.createRenderPipeline({layout:'auto',vertex:{module:m},fragment:{module:m,targets:[{format:'rgba8unorm'}]}}),b=d.createBuffer({size:256*64,usage:9}),e=d.createCommandEncoder(),r=e.beginRenderPass({colorAttachments:[{view:t.createView(),loadOp:'clear',storeOp:'store'}]}); r.setPipeline(p); r.draw(3); r.end(); e.copyTextureToBuffer({texture:t},{buffer:b,bytesPerRow:256},[64,64]); d.queue.submit([e.finish()]);
  const ok=await Promise.race([b.mapAsync(1).then(()=>1),new Promise(r=>setTimeout(r,8000))]); if(!ok) return {name,soft,bad:'the card never answered',err,lost}; const q=[...new Uint8Array(b.getMappedRange()).slice(0,4)]; d.destroy();
  return {name,soft,pixel:q,err,bad:q[0]===255&&q[1]>126&&q[1]<129?null:'wrong colours'}; }"""

SCENE = """async ([battle, kit, quality, seconds, action, frames = 0, useCounters = true]) => {
  const port = window.GPU?.errors ? GPU : null; // older checkouts only have the browser's GPU interface
  const device = port?.webgpu ? renderer.backend.device : null;
  const gl = device ? null : renderer.backend?.gl || renderer.getContext();
  const pixel = new Uint8Array(4);
  function sync() {
    if (device) return device.queue.onSubmittedWorkDone();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  }
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

  // Re-seed every scene so switching backends or changing the scene list starts the same battle.
  let seed = 369234;
  Math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  if (typeof AUTO !== 'undefined') AUTO.set(quality);
  else gfx = quality;
  resize();
  kitId = kit;
  choose(BATTLES[battle]);
  for (let i = 0; seen < pend && i < 600; i++) await wait(50);
  if (seen < pend) throw Error('Scene images did not load');
  const start = performance.now();
  await deploy();
  if (kit === 'tank' && typeof ABRAMS !== 'undefined') {
    // Start the asynchronous model loader without advancing the battle. A slow
    // download must neither move the armies nor let the placeholder tank pass.
    const timeout = performance.now() + 40000;
    while (!ABRAMS.ready) {
      if (performance.now() >= timeout) throw Error('Abrams model did not load for ' + gfx);
      ABRAMS.step(0);
      await wait(60);
    }
  }
  if (port && PERF.ready) await PERF.ready();
  const startup = performance.now() - start;
  const flash = document.getElementById('flash');
  if (flash) flash.style.display = 'none';

  // Move ordinary infantry only. Equipment, support units and reinforcements
  // have their own movement logic and cannot be repositioned independently.
  const near = men.filter(s => s.side === 1 && s.g && !s.out && !s.d.gun &&
      !s.d.horse && s.d.h < 2.2 && live(s)).slice(0, 60);
  near.forEach((s, i) => {
    if (s.st === 'dead') return;
    s.st = 'adv';
    s.w = null;
    s.nv = 9;
    s.x = P.x + (i % 12 - 5.5) * 1.3;
    s.z = P.z + 9 + Math.floor(i / 12) * 1.5;
    s.y = H(s.x, s.z);
  });
  P.yaw = 0;
  P.pitch = -.08;
  for (let i = 0; i < 8; i++) {
    update(1/60);
    draw();
    await sync();
  }
  await wait(800);

  // Read back after each draw. Real gameplay can overlap CPU and GPU work, so this
  // measures the full cost of a frame, not the display's refresh rate.
  const simulation = [], submission = [], total = [];
  let most = 0;
  const deadline = performance.now() + seconds * 1000;
  for (let n = 0; frames ? n < frames : performance.now() < deadline && n < seconds * 200; n++) {
    P.hp = K.hp;
    P.alive = true;
    if (action === 'fight' && n % 45 === 20) {
      burst(P.x + (n % 3 - 1) * 3, H(P.x, P.z + 10) + .3, P.z + 10, 4.3);
    }
    const a = performance.now();
    update(1/60);
    const b = performance.now();
    draw();
    const c = performance.now();
    await sync();
    simulation.push(b - a);
    submission.push(c - b);
    total.push(performance.now() - a);
    if (typeof RAG !== 'undefined') most = Math.max(most, RAG.live.length);
    if (n % 10 === 9) await wait(0);
  }
  function percentile(samples, fraction = .5) {
    const sorted = [...samples].sort((a, b) => a - b);
    const index = Math.min(sorted.length - 1, Math.floor(sorted.length * fraction));
    return +sorted[index].toFixed(2);
  }
  const canvas = renderer.domElement;
  const pic = await new Promise(resolve => requestAnimationFrame(() => {
    draw();
    resolve(canvas.toDataURL('image/jpeg', .88));
  }));
  const calls = renderer.info.render.drawCalls ?? renderer.info.render.calls;
  const triangles = renderer.info.render.triangles;
  const image = new Image();
  image.src = pic;
  await image.decode();
  const small = document.createElement('canvas');
  small.width = 64;
  small.height = 36;
  const ctx = small.getContext('2d');
  ctx.drawImage(image, 0, 0, 64, 36);
  const data = ctx.getImageData(0, 0, 64, 36).data;
  let lum = 0;
  for (let i = 0; i < data.length; i += 4) lum += data[i] + data[i+1] + data[i+2];

  // Compare lighting stages on the same frozen frame. Keep these extra draws
  // out of the timed scenes before and after sustained play.
  const light = [];
  if (useCounters && typeof LIGHT !== 'undefined') {
    try {
      do {
        const samples = [];
        for (let i = 0; i < 45; i++) {
          const tick = performance.now();
          draw();
          await sync();
          if (i >= 5) samples.push(performance.now() - tick);
        }
        light.push(percentile(samples));
      } while (LIGHT.less());
    } finally {
      LIGHT.level(gfx);
    }
  }

  // Read optional hardware counters separately to keep query overhead out of frame times.
  let gpuMs = null;
  if (port?.timing && useCounters) {
    try {
      const times = [];
      await port.timing();
      for (let i = 0; i < 20; i++) {
        update(1/60);
        draw();
        await sync();
        times.push(await port.timing());
      }
      gpuMs = percentile(times) || null;
    } catch (error) {
      port.errors.push('timing: ' + error.message);
    }
  }
  return {
    frames:total.length, fps:Math.round(1000 / percentile(total)),
    median_ms:percentile(total), p95_ms:percentile(total, .95), worst_ms:percentile(total, 1),
    game_ms:percentile(simulation), draw_code_ms:percentile(submission), gpu_ms:gpuMs,
    light_ms:light, load_light_ms:typeof LIGHT === 'undefined' ? 0 : Math.round(LIGHT.ms),
    start_ms:Math.round(startup), staged:near.length, ragdolls:most, soldiers:men.length, calls,
    mtris:+(triangles / 1e6).toFixed(1), lum:Math.round(lum / (small.width * small.height * 3)),
    width:canvas.width, height:canvas.height, quality:gfx,
    backend:port?.backend || 'webgl2', compute:!!port?.compute, lost:port?.lost || null,
    errors:port?.errors.slice(0, 5) || [], times:total.map(v => +v.toFixed(2)), pic
  };
}"""


# Real-time play intentionally has no GPU fence. The separate SCENE runs before and
# after play measure the whole frame through GPU completion at a fixed timestep.
PLAY = """async ([id, span, turn]) => {
  const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
  let seed = 369234 + turn;
  Math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  const begin = performance.now();
  mode = 'menu';
  kitId = 'marine';
  choose(BATTLES.find(b => b.id === id));
  for (let i = 0; i < 600 && seen < pend; i++) await new Promise(resolve => setTimeout(resolve, 30));
  if (seen < pend) throw Error('Scene images did not load');
  await deploy();
  await PERF.busy;
  // The first callback can carry a timestamp from before the synchronous
  // deployment work. Count that gap in deployment, never in play as well.
  await nextFrame();
  const deployMs = performance.now() - begin;
  const troops = men.length;
  const intervals = [], cpu = [];
  P.pitch = -.035;
  const start = await nextFrame();
  let last = start, seconds = 0;
  do {
    const tick = performance.now();
    P.hp = K.hp;
    P.alive = true;
    // Walk out of the ranks, sweep the line and fire one aimed burst every four seconds.
    keys.KeyW = seconds < 1.6;
    const cycle = seconds % 4;
    keys.aim = cycle > 1.2 && cycle < 2.7;
    keys.fire = cycle > 1.5 && cycle < 2;
    P.yaw = .17 * Math.sin(seconds * .58);
    update(Math.min(.1, (intervals.at(-1) || 16.67) / 1000));
    draw();
    cpu.push(performance.now() - tick);
    const stamp = await nextFrame();
    intervals.push(stamp - last);
    last = stamp;
    seconds = (last - start) / 1000;
  } while (seconds < span && !ending && mode === 'play' && !window.GPU?.lost);

  const sorted = [...intervals].sort((a, b) => a - b);
  cpu.sort((a, b) => a - b);
  const percentile = (values, fraction) => +values[Math.floor(values.length * fraction)].toFixed(2);
  const {geometries, textures} = renderer.info.memory;
  return {
    id, seconds, deployMs, frames:intervals.length, fps:+(intervals.length / seconds).toFixed(2),
    median:percentile(sorted, .5), p95:percentile(sorted, .95), p99:percentile(sorted, .99),
    worst:sorted.at(-1), late:intervals.filter(v => v > 25).length, cpu:percentile(cpu, .5),
    troops, gfx, shots:stats.shots, geometry:geometries, textures,
    backend:window.GPU?.backend || 'webgl2', errors:window.GPU?.errors || [], lost:window.GPU?.lost || null,
    intervals:intervals.map(v => +v.toFixed(2))
  };
}"""


def thermal_state():
    """macOS reports 0 nominal, 1 fair, 2 serious, 3 critical. It does not report degrees."""
    if not MAC:
        return None
    script = 'ObjC.import("Foundation"); $.NSProcessInfo.processInfo.thermalState'
    try:
        return int(subprocess.check_output(
            ["/usr/bin/osascript", "-l", "JavaScript", "-e", script],
            timeout=3, stderr=subprocess.DEVNULL,
        ))
    except (OSError, ValueError, subprocess.SubprocessError):
        return None


def battle_index(names, battle):
    return int(battle) if battle.isdigit() else names.index(battle)


def selected_battles(names):
    for battle in os.environ.get("BATTLES", " ".join(names)).split():
        yield battle_index(names, battle)


def sustained_run(browser, page, errors, page_for, kind):
    """Keep one browser process warm. Each phase gets a clean page and the same initial seed."""
    out = Path(OUT) / kind
    out.mkdir(exist_ok=True)

    def save(name, data):
        (out / f"{name}.json").write_text(json.dumps(data, indent=1))

    meta = page.evaluate("""() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      const ext = gl?.getExtension('WEBGL_debug_renderer_info');
      const info = window.GPU?.webgpu ? renderer.backend.device.adapterInfo : null;
      return {name:ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null,
              backend:window.GPU?.backend || 'webgl2', compute:!!window.GPU?.compute,
              vendor:info?.vendor, architecture:info?.architecture, software:info?.isFallbackAdapter,
              names:BATTLES.map(b => b.id)};
    }""")
    names = meta["names"]
    indices = list(selected_battles(names))
    if not indices:
        raise ValueError("Select at least one battle.")
    meta.update(browser=browser.version, begin=time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                thermal=thermal_state(), width=W, height=H, goal=GOAL, span=SPAN,
                frames=FRAMES, battles=[names[i] for i in indices])
    save("meta", meta)
    if meta.get("software"):
        raise RuntimeError("Sustained play requires a hardware adapter.")

    for phase in ("suite", "play", "hot"):
        if phase != "suite":
            page, errors = page_for(browser, kind)
        records = []
        elapsed = 0
        order = cycle(indices) if phase == "play" else indices
        for turn, index in enumerate(order):
            battle = names[index]
            if phase == "play":
                record = page.evaluate(PLAY, [battle, min(SPAN, GOAL - elapsed), turn])
                elapsed += record["seconds"]
                record["elapsed"] = elapsed
                summary = f'{elapsed:.1f} s, {record["fps"]} fps, p95 {record["p95"]} ms'
            else:
                record = page.evaluate(SCENE, [index, "marine", "high", SECONDS, "fight", FRAMES, False])
                record["id"] = battle
                jpeg = base64.b64decode(record.pop("pic").split(",")[1])
                (out / f"{phase}-{battle}.jpg").write_bytes(jpeg)
                summary = f'median {record["median_ms"]} ms, p95 {record["p95_ms"]} ms'
            record["thermal"] = thermal_state()
            record["pageErrors"] = errors.copy()
            records.append(record)
            save(phase, records)
            say(phase, battle, summary, "thermal", record["thermal"])
            if (record.get("gfx", record.get("quality")) != "high" or record.get("lum", 255) < 3
                    or record["backend"] != meta["backend"] or record["errors"] or record["lost"] or record["pageErrors"]):
                raise RuntimeError(f"Invalid result for {phase} {battle}. See {out / phase}.json")
            if phase == "play" and elapsed >= GOAL:
                break
        page.close()


def scenarios(names):
    """Use battle IDs for the extra scenarios so new battles can change the order."""
    if "SCENES" in os.environ:
        for spec in os.environ["SCENES"].split():
            battle, kit, action = spec.split(":")
            if kit not in ("marine", "gunner", "tank", "apache") or action not in ("look", "fight"):
                raise ValueError(f"Invalid scene {spec}")
            yield battle_index(names, battle), [(kit, action)]
        return

    for index in selected_battles(names):
        cases = [("marine", "look"), ("marine", "fight")]
        if names[index] == "cannae":
            cases.append(("apache", "fight"))
        if names[index] == "shiroyama":
            cases.append(("tank", "fight"))
        yield index, cases


def scenes(names):
    for index, cases in scenarios(names):
        for quality in os.environ.get("QUALITY", "high medium low").split():
            if quality not in ("high", "medium", "low"):
                raise ValueError(f"Invalid graphics quality {quality}")
            for kit, action in cases:
                yield index, quality, kit, action


def main():
    from playwright.sync_api import sync_playwright
    url, checkout = serve()  # keep the temporary checkout alive while the server reads it
    results = []
    failed = False
    with sync_playwright() as pw:
        args = shlex.split(os.environ.get("CHROME_ARGS", ""))
        mine = [("CHROME_ARGS", "--headful" not in args, args)] if args else []

        def launch(way):
            opts = {"executable_path": CHROME} if CHROME else {"channel": "chromium"}
            return pw.chromium.launch(args=BASE + way[2], headless=way[1], timeout=60000, **opts)

        def find(kind):
            for way in mine + (GPU_WAYS if kind == "webgpu" else GL_WAYS):
                if not MAC and not way[1] and not os.environ.get("DISPLAY"):
                    continue
                b = None
                try:
                    b = launch(way)
                    p = b.new_page()
                    p.goto(url + "battles.js")
                    if kind == "webgpu":
                        r = p.evaluate(PROBE)
                        say(f"  {way[0]}: {r.get('name') or ''} {r.get('bad') or 'draws correctly'}{' (software)' if r.get('soft') else ''} {r.get('err') or ''}")
                        ok = not r.get("bad") and not r.get("err") and (not r.get("soft") or os.environ.get("ALLOW_SOFTWARE"))
                    else:
                        n = p.evaluate("()=>{ const g=document.createElement('canvas').getContext('webgl2'),e=g&&g.getExtension('WEBGL_debug_renderer_info'); return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):'none'; }")
                        say(f"  {way[0]}: {n}")
                        ok = n != "none" and (not re.search("swiftshader|llvmpipe", n, re.I) or os.environ.get("ALLOW_SOFTWARE"))
                    b.close()
                    if ok:
                        return way
                except Exception as e:
                    say(f"  {way[0]}: Chrome stopped: {str(e).splitlines()[0][:200]}")
                    try:
                        b and b.close()
                    except Exception:
                        pass
            return None

        def page_for(b, kind):
            page = b.new_page(viewport={"width": W, "height": H})
            page.set_default_timeout(180000)
            errors = []

            def report(*parts):
                errors.append(" ".join(map(str, parts)))
                say(*parts)

            page.on("pageerror", lambda e: report("PAGE ERROR", str(e)[:600]))
            page.on("console", lambda m: report("PAGE SAYS", m.text[:400]) if m.type == "error" and not re.search("ERR_|Failed to load resource", m.text) else None)
            page.on("response", lambda r: report("MISSING", r.status, r.url[:200]) if r.status >= 400 and "favicon" not in r.url else None)
            page.on("requestfailed", lambda r: report("DID NOT LOAD", r.url[:200], r.failure))
            options = json.dumps({"gl": kind == "webgl", "trackTimestamp": not SUSTAIN})
            page.add_init_script(f"window.__manual=1; window.__noauto=1; window.GPU0={options};")
            if SUSTAIN:
                page.add_init_script("""{
                  let seed = 369234;
                  Math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
                  localStorage.setItem('wc.gfx', JSON.stringify('high'));
                }""")
            page.goto(url)
            try:
                page.wait_for_function("typeof deploy==='function' && typeof seen!=='undefined' && seen>=pend && (!window.GPU?.errors || GPU.ready)")
            except Exception:
                say("The game did not get ready. Its state:", page.evaluate("JSON.stringify({gpu:window.GPU?.errors?{ready:GPU.ready,backend:GPU.backend,errors:GPU.errors,lost:GPU.lost}:'boot.js did not start',pictures:typeof seen==='undefined'?'none asked for':seen+' of '+pend})"))
                raise
            try:
                page.wait_for_function("typeof RAG==='undefined'||RAG.world", timeout=20000)
            except Exception:
                report("Ragdoll physics did not load")
            page.evaluate("() => { grab = () => {}; }")  # benchmarks do not need pointer lock
            if SUSTAIN:
                page.evaluate("async () => { Snd.init(); await Snd.bankReady; }")
            return page, errors

        kinds = [k for k in ("webgpu", "webgl") if not ONLY or k == ONLY]
        completed = False
        for kind in kinds:
            if kind == "webgl" and completed and not os.environ.get("ALSO_WEBGL") and not ONLY:
                break
            say("Looking for a way to use", "WebGPU" if kind == "webgpu" else "WebGL 2")
            way = find(kind)
            if not way:
                say("  none of them draws on the card")
                failed |= bool(ONLY or os.environ.get("ALSO_WEBGL"))
                continue
            say("Using:", way[0])
            b = launch(way)
            page, errors = page_for(b, kind)
            got = page.evaluate("window.GPU?.errors?GPU.backend:'webgl2'")
            if (got == "webgpu") != (kind == "webgpu"):
                say("The game chose", got, "instead:", page.evaluate("window.GPU?.errors||[]"))
                b.close()
                failed |= bool(ONLY or os.environ.get("ALSO_WEBGL"))
                continue
            if SUSTAIN:
                sustained_run(b, page, errors, page_for, kind)
                completed = True
                b.close()
                continue
            names = page.evaluate("BATTLES.map(b=>b.id||b.name||'battle')")
            for i, q, kit, what in scenes(names):
                name = f"{names[i]}-{kit}-{what}-{q}-{kind}"
                try:
                    r = page.evaluate(SCENE, [i, kit, q, SECONDS, what, FRAMES])
                except Exception as e:
                    failed = True
                    say(f"{name}: stopped: {str(e).splitlines()[0][:300]}")
                    b.close()
                    b = launch(way)
                    page, errors = page_for(b, kind)
                    continue
                with open(os.path.join(OUT, name + ".jpg"), "wb") as f:
                    f.write(base64.b64decode(r.pop("pic").split(",")[1]))
                r["scene"] = name
                results.append(r)
                completed = True
                failed |= bool(r["lum"] < 3 or r["lost"] or r["errors"] or r["backend"] != got)
                with open(os.path.join(OUT, "frames.json"), "w") as f:
                    json.dump(results, f)
                summary = {k: v for k, v in r.items() if k not in ("times", "scene") and v not in (None, [])}
                say(f"{name:44}", "BLACK PICTURE " if r["lum"] < 3 else "", json.dumps(summary))
            b.close()
    return completed and not failed


# A notebook runs scripts inside an event loop, where Playwright only works on a thread of its own.
success = False


def run():
    global success
    try:
        prepare()
        success = main()
    except Exception as e:
        say("Stopped early:", str(e)[:1500])


if __name__ == "__main__":
    t = threading.Thread(target=run)
    t.start()
    t.join()
    if not success:
        sys.exit(f"Benchmark incomplete. See {OUT}/report.txt")
    say("Done. Pictures and numbers are in", OUT)
