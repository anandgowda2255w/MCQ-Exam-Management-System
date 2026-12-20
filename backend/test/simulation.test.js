import {test} from "node:test";
import assert from "node:assert/strict";
import {simulate} from "../lab/simulate.js";
test("fixed-seed Rasch simulation",()=>{
 const r=simulate();
 console.log("SIMULATED",r);
 assert.ok(Number.isFinite(r.adaptive)&&Number.isFinite(r.fixed));
});