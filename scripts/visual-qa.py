"""Compare static storefront screenshots, using a fixed consent/remote-data fixture."""
import functools
import http.server
import json
import os
import pathlib
import shutil
import subprocess
import tempfile
import threading
import urllib.parse
from PIL import Image, ImageChops

ROOT = pathlib.Path.cwd()
REPORT = ROOT / "qa-report"
REPORT.mkdir(exist_ok=True)
CHROME = shutil.which("google-chrome") or shutil.which("chromium")
if not CHROME:
    raise RuntimeError("Chromium is required")
FIXTURE = """<script>
localStorage.setItem("zausmivka_cookie_preferences_v2",JSON.stringify({version:2,necessary:true,functional:false,analytics:false,marketing:false}));
const fetchOriginal=window.fetch.bind(window);
window.fetch=async (url,options)=>{
 const u=String(url);
 if(u.includes("supabase.co/")){
   let value=[];
   if(u.includes("gift_shop_settings?select=active_campaign"))value=[{active_campaign:new URLSearchParams(location.search).get("campaign")||"christmas"}];
   if(u.includes("gift_shop_settings?select=checkout_enabled"))value=[{checkout_enabled:false}];
   return new Response(JSON.stringify(value),{status:200,headers:{"Content-Type":"application/json"}});
 }
 return fetchOriginal(url,options);
};
</script><style>*,*::before,*::after{animation-duration:0s!important;transition-duration:0s!important;caret-color:transparent!important}</style>"""

class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        path = self.translate_path(urllib.parse.urlsplit(self.path).path)
        if os.path.isdir(path):
            path = os.path.join(path, "index.html")
        if path.endswith(".html") and os.path.isfile(path):
            data = pathlib.Path(path).read_text(encoding="utf-8").replace("</head>", FIXTURE + "</head>")
            body = data.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type","text/html; charset=utf-8")
            self.send_header("Content-Length",str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()
    def log_message(self,*args):
        pass

def capture(root, prefix):
    server = http.server.ThreadingHTTPServer(("127.0.0.1",0), functools.partial(Handler,directory=str(root)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    cases = [("home", "/?campaign=christmas"),("collections","/collections/?campaign=christmas"),("catalog","/products/?campaign=christmas"),("cart","/cart/?campaign=christmas")]
    for name,path in cases:
        for width in (390,1366):
            with tempfile.TemporaryDirectory() as profile:
                destination = REPORT / f"{prefix}-{name}-{width}.png"
                subprocess.run([CHROME,"--headless","--no-sandbox","--disable-dev-shm-usage","--disable-gpu",
                                "--hide-scrollbars","--force-device-scale-factor=1","--force-prefers-reduced-motion",
                                f"--user-data-dir={profile}",f"--window-size={width},900","--virtual-time-budget=1800",
                                f"--screenshot={destination}",f"http://127.0.0.1:{server.server_port}{path}"],
                               check=True,timeout=35,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
                if not destination.exists():
                    raise RuntimeError(f"No screenshot: {destination}")
    server.shutdown()
    server.server_close()

base=os.getenv("BASE_SHA","")
if not base or not base.strip("0"):
    base=subprocess.check_output(["git","rev-parse","HEAD^"],text=True).strip()
# No checkout or modification of the actual branch.
with tempfile.TemporaryDirectory() as tmp:
    previous=pathlib.Path(tmp)/"previous"
    subprocess.run(["git","worktree","add","--detach",str(previous),base],check=True)
    try:
        capture(previous,"before")
        capture(ROOT,"after")
    finally:
        subprocess.run(["git","worktree","remove","--force",str(previous)],check=True)

results=[]
for after in sorted(REPORT.glob("after-*.png")):
    before=REPORT/after.name.replace("after-","before-",1)
    with Image.open(before) as a, Image.open(after) as b:
        a,b=a.convert("RGB"),b.convert("RGB")
        if a.size!=b.size:
            raise RuntimeError("Screenshot dimensions differ")
        diff=ImageChops.difference(a,b)
        pixels=list(diff.getdata())
        changed=sum(max(p)>20 for p in pixels)
        percent=round(100*changed/len(pixels),3)
        diff.save(REPORT/after.name.replace("after-","diff-",1))
        results.append({"case":after.stem[6:],"changed_pixels_percent":percent})
        print(f"{after.stem}: {percent}% changed",flush=True)
(REPORT/"visual-differences.json").write_text(json.dumps(results,indent=2))
# Deliberate redesigns may legitimately change pixels, so report rather than reject them.
