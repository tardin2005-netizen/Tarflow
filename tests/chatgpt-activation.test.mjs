import test from "node:test";
import assert from "node:assert/strict";
import {TASKS,preferences} from "../src/lib/chatgptActivation.mjs";
test("exactly three templates, unique identifiers",()=>{assert.equal(TASKS.length,3);assert.equal(new Set(TASKS.map(t=>t.id)).size,3)});
test("consent revocation disables all preferences",()=>assert.deepEqual(preferences(false,["daily","weekly","monthly"]),{version:1,enabled:false,daily:false,weekly:false,monthly:false}));
test("explicit selection only",()=>assert.deepEqual(preferences(true,["weekly"]),{version:1,enabled:true,daily:false,weekly:true,monthly:false}));
