import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const home = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const features = readFileSync(new URL("../site-features.js", import.meta.url), "utf8");
const presets = readFileSync(new URL("../campaigns.js", import.meta.url), "utf8");
const routes = ["index.html","collections/index.html","products/index.html","collection/index.html",
  "product/index.html","about/index.html","bulk/index.html","contact/index.html","cart/index.html","cookies/index.html"];
const keys = ["christmas","new_year","easter","valentine","womens_day","martenitsa","everyday"];
const read = (name) => readFileSync(new URL("../" + name, import.meta.url), "utf8");

test("all seven seasonal photographs and labels are pre-rendered for instant first paint", () => {
  for (const key of keys) {
    assert.match(home, new RegExp('data-season-content="' + key + '"'));
    assert.match(css, new RegExp('html\\[data-campaign="' + key + '"\\]\\{[^}]*--instant-season-photo:url'));
    assert.ok(presets.includes(key + ": {"));
  }
  assert.match(home, /class="seasonal-photo"/);
  assert.ok(home.includes('data-campaign="'+JSON.parse(read("store-publication.json")).campaign+'"'));
  assert.doesNotMatch(home, /id="instant-season-boot"/);
  assert.doesNotMatch(css, /Campaign boot screen|body\[data-page\]::before/);
  assert.doesNotMatch(features, /mainPhoto\.decode\(\)/);
});

test("all pages show a valid first-paint holiday without executing async JavaScript", () => {
  for (const route of routes) {
    const html = read(route);
    assert.ok(html.includes('data-campaign="'+JSON.parse(read("store-publication.json")).campaign+'"'), route);
    assert.match(html, /data-season-content="christmas"/, route);
    assert.match(html, /data-season-content="easter"/, route);
    assert.match(html, /data-season-content="new_year"/, route);
    assert.match(html, /data-season-content="valentine"/, route);
    assert.doesNotMatch(html, /Visible failsafe|instant-season-boot/, route);
    const early = html.match(/<script>\/\* (?:Set active appearance before CSS|Choose before paint|Active appearance before CSS, no fetch and no storage writes\.)[\s\S]*?<\/script>/)?.[0];
    assert.ok(early, "Missing early holiday selection script in " + route);
    assert.doesNotMatch(early,/fetch\(|localStorage|sessionStorage|document\.write|document\.body/);
  }
});

test("holiday choice is based on query and history without moving or blanking the page", () => {
  const script = home.match(/<script>\/\* (?:Set active appearance before CSS|Active appearance before CSS, no fetch and no storage writes\.)[\s\S]*?<\/script>/)?.[0];
  assert.ok(script);
  const code = script.replace(/^<script>/,"").replace(/<\/script>$/,"");
  for (const key of keys) {
    const doc = {documentElement:{dataset:{campaign:"valentine"}}};
    const location={search:"?campaign="+key};
    const history={state:null};
    new Function("document","location","history","URLSearchParams",code)(doc,location,history,URLSearchParams);
    assert.equal(doc.documentElement.dataset.campaign,key);
  }
  const bad={documentElement:{dataset:{campaign:"valentine"}}};
  new Function("document","location","history","URLSearchParams",code)(
    bad,{search:"?campaign=invalid"},{state:null},URLSearchParams
  );
  assert.equal(bad.documentElement.dataset.campaign,"valentine");
});

test("subsequent campaign switches retain the preset DOM and URL on refresh", () => {
  assert.match(features, /querySelector\?\.\("\[data-season-content\]"\)/);
  assert.match(features, /address\.searchParams\.set\("campaign", key\)/);
  assert.match(features, /history\.replaceState/);
  assert.doesNotMatch(features,/mainPhoto\.decode\(\)/);
});


test("home preloads only the first-paint campaign and reuses the CSS asset URL",()=>{
 const script=home.match(/<script>\/\* Preload only the selected first-paint campaign photo\. \*\/[\s\S]*?<\/script>/)?.[0];
 assert.ok(script,"missing early image preload");
 assert.ok(home.indexOf(script)<home.indexOf('rel="stylesheet"'));
 const execute=new Function("document",script.replace(/^<script>/,"").replace(/<\/script>$/,""));
 for(const key of keys){
  const links=[];const document={documentElement:{dataset:{campaign:key}},createElement:()=>({setAttribute(name,value){this[name]=value}}),head:{appendChild:link=>links.push(link)}};
  execute(document);assert.equal(links.length,1);assert.equal(links[0].rel,"preload");assert.equal(links[0].as,"image");assert.equal(links[0].fetchpriority,"high");assert.ok(css.includes('url("'+links[0].href+'")'),key);
 }
});
