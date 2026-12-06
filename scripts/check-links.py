#!/usr/bin/env python3
"""Check repository links and deployed pages, without submitting forms."""
import argparse
import concurrent.futures
import json
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote, urlunsplit
from urllib.request import Request, urlopen
from urllib.error import HTTPError

ROOT=Path(__file__).resolve().parents[1]
ORIGIN="https://quarcotm.github.io/gift-shop/"
PREFIX=urlsplit(ORIGIN).path
class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.base=None
        self.links=[]
        self.ids=set()
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if a.get("id"): self.ids.add(a["id"])
        if tag=="base":
            self.base=a.get("href")
            return
        if tag=="meta" and a.get("property") in ("og:image","og:url") and a.get("content"):
            self.links.append((tag,"content",a["content"],self.getpos()[0]))
        for key in ("href","src","poster"):
            if a.get(key): self.links.append((tag,key,a[key],self.getpos()[0]))
    handle_startendtag=handle_starttag

def parse(path):
    p=Page()
    p.feed(path.read_text(encoding="utf-8"))
    return p

def resolve_local(url):
    u=urlsplit(url)
    if u.netloc!=urlsplit(ORIGIN).netloc or not u.path.startswith(PREFIX): return None
    target=(ROOT/unquote(u.path[len(PREFIX):])).resolve()
    if not target.is_relative_to(ROOT): return None
    if target.is_dir(): target=target/"index.html"
    return target

def http_check(url):
    try:
        with urlopen(Request(url,headers={"User-Agent":"ZaUsmivka-LinkCheck/1.0","Accept":"*/*"}),timeout=15) as response:
            return (url,response.status,"ok" if 200<=response.status<400 else "warning")
    except HTTPError as e:
        return (url,e.code,"broken" if e.code in (404,410) else "warning")
    except Exception:
        return (url,0,"warning")

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--live",action="store_true")
    args=parser.parse_args()
    pages={p:parse(p) for p in ROOT.rglob("*.html") if not any(x.startswith(".") or x=="node_modules" for x in p.relative_to(ROOT).parts)}
    problems=[]; checked=set(); external=set(); live=set()
    def check(source,line,raw,base,fragment=True):
        if raw.startswith(("mailto:","tel:","data:","javascript:","blob:")): return
        url=urljoin(base,raw); u=urlsplit(url)
        if u.scheme not in ("http","https"): return
        if u.netloc!=urlsplit(ORIGIN).netloc or not u.path.startswith(PREFIX):
            if u.scheme=="https" and not u.username and not u.password:
                external.add(urlunsplit((u.scheme,u.netloc,u.path,"","")))
            return
        path=resolve_local(url)
        checked.add(urlunsplit((u.scheme,u.netloc,u.path,"","")))
        if path is None or not path.is_file():
            problems.append(f"{source.relative_to(ROOT)}:{line}: missing {raw}")
        elif fragment and u.fragment and path in pages and unquote(u.fragment) not in pages[path].ids:
            problems.append(f"{source.relative_to(ROOT)}:{line}: missing fragment {raw}")
    for path,page in pages.items():
        doc=urljoin(ORIGIN,path.relative_to(ROOT).as_posix())
        base=urljoin(doc,page.base or "")
        for tag,key,raw,line in page.links:
            check(path,line,raw,doc if raw.startswith("#") else base)
        if path.name=="index.html":
            live.add(urljoin(ORIGIN,path.relative_to(ROOT).as_posix().removesuffix("index.html")))
    for path in ROOT.glob("*.css"):
        for m in re.finditer(r'url\(\s*["\']?([^)"\']+)["\']?\s*\)',path.read_text()):
            check(path,1,m.group(1).strip(),urljoin(ORIGIN,path.name),False)
    for path in ROOT.glob("*.js"):
        for m in re.finditer(r'\bfrom\s+["\'](\./[^"\']+)["\']',path.read_text()):
            check(path,1,m.group(1),urljoin(ORIGIN,path.name),False)
    sitemap=ROOT/"sitemap.xml"
    if sitemap.exists():
        for m in re.finditer(r"<loc>(.*?)</loc>",sitemap.read_text()):
            check(sitemap,1,m.group(1),ORIGIN,False)
            live.add(m.group(1))
    print(f"Checked {len(pages)} HTML pages, {len(checked)} unique local targets.")
    for p in sorted(set(problems)): print("BROKEN",p)
    if args.live:
        # Fixed links from checked-in HTML, never customer data, secrets or tracking parameters.
        targets=sorted(live|checked|external)
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
            results=list(pool.map(http_check,targets))
        for url,status,kind in results:
            print(kind.upper(),status,url)
            if kind=="broken" or (url.startswith(ORIGIN) and kind!="ok"):
                problems.append(f"{status} {url}")
        (ROOT/"link-report.json").write_text(json.dumps({"local_pages":len(pages),"local_targets":len(checked),"problems":sorted(set(problems)),"http":[{"url":u,"status":s,"result":k} for u,s,k in results]},ensure_ascii=False,indent=2))
    if problems: raise SystemExit(1)
if __name__=="__main__": main()
