import test from "node:test";
import assert from "node:assert/strict";
import {stockValue,assemblyParts,sortPrice} from "../operations-ui.js";
test("warehouse counts components only, at cent precision",()=>{assert.equal(stockValue([{units:3,unit_cost:0.1},{units:10,unit_cost:2.35}]),23.8)});
test("assembly is aggregated from historical snapshots rather than live recipes",()=>{assert.deepEqual(assemblyParts([{assembly_snapshot:[{id:"a",name:"Кутия",units:2}]},{assembly_snapshot:[{id:"a",name:"Кутия",units:3}]}]),[{name:"Кутия",units:5}])});
test("sorting respects prices and leaves source order unchanged",()=>{const p=[{price_eur:20},{price_eur:5},{price_eur:10}];assert.deepEqual(sortPrice(p,"asc").map(x=>x.price_eur),[5,10,20]);assert.deepEqual(sortPrice(p,"desc").map(x=>x.price_eur),[20,10,5]);assert.equal(p[0].price_eur,20)});

import {promoPayable} from "../cart-promo.js";
test("fixed and percentage discounts do not produce negative totals",()=>{assert.equal(promoPayable(20,{amount_off_eur:5}),15);assert.equal(promoPayable(20,{amount_off_eur:50}),0);assert.equal(promoPayable(39.8,{percent_off:10}),35.82)});

import {purchaseCost} from "../operations-ui.js";
test("bulk purchase 17 for 16 preserves total, avoids early cent rounding",()=>{const c=purchaseCost(17,16,"total");assert.equal(c.unit,0.94117647);assert.equal(c.total,16);assert.equal(stockValue([{units:17,unit_cost:c.unit}]),16);assert.deepEqual(purchaseCost(17,2,"unit"),{unit:2,total:34});assert.equal(purchaseCost(0,16,"total"),null);assert.equal(purchaseCost(17,16.001,"total"),null)});
