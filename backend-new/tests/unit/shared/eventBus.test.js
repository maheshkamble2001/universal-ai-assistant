import test from "node:test";
import assert from "node:assert/strict";
import {createEventBus} from "../../../src/shared/events/eventBus.js";
test("emits payload and supports unsubscribe",()=>{const bus=createEventBus();let got=null;const off=bus.on("sample",v=>got=v);bus.emit("sample",{ok:true});assert.deepEqual(got,{ok:true});off();bus.emit("sample",{ok:false});assert.deepEqual(got,{ok:true});});
