import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const luminance=hex=>{const c=hex.replace("#","").match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};
const ratio=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
const composite=(rgb,alpha)=>rgb.map(x=>Math.round(x*alpha+255*(1-alpha)).toString(16).padStart(2,"0")).join("");
test("accessible text and control tokens retain brand colors",()=>{
 const css=read("styles.css"),admin=read("admin.css");
 for(const [a,b] of [["665c52","f7f3eb"],["665c52","fffcf6"],["80603c","efe6d8"],["80603c","f7f3eb"],["6b6056","fffcf6"],["62665c","f3eee6"],["80603c","f3eee6"],["fff9ee","526e5a"]])assert.ok(ratio(a,b)>=4.5,a+" on "+b);
 for(const b of ["f7f3eb","fffdf9","f3eee6"])assert.ok(ratio("8a7b6e",b)>=3);
 assert.ok(ratio("ffffff",composite([31,23,21],.64))>=4.5);
 assert.ok(ratio("ffffff",composite([31,23,21],.68))>=4.5);
 for(const s of [css,admin]){assert.match(s,/--gold-text:#80603c/);assert.match(s,/--control-border:#8a7b6e/);assert.match(s,/--wine:#752f3f/);assert.match(s,/outline:3px solid var\(--wine\)/)}
 assert.match(css,/--muted:#665c52/);assert.match(admin,/--muted:#62665c/);
 assert.match(css,/\.collection-card \.collection-number\{\s*color:#fff;background:rgba\(31,23,21,\.68\)/);
 assert.match(admin,/\.campaign-preview-logo,\.campaign-preview small\{color:#fff;background:rgba\(31,23,21,\.68\)/);
});
