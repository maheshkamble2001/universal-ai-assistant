import { EventEmitter } from "node:events";
export function createEventBus({maxListeners=25}={}){const emitter=new EventEmitter();emitter.setMaxListeners(maxListeners);return Object.freeze({on(name,listener){emitter.on(name,listener);return ()=>emitter.off(name,listener);},once:(name,listener)=>emitter.once(name,listener),emit:(name,payload)=>emitter.emit(name,payload)});}
