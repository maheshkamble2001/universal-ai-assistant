export class ServiceContainer {
 #registrations=new Map();#instances=new Map();#resolving=[];
 registerValue(token,value){return this.#register(token,{kind:"value",value});}
 registerFactory(token,factory){return this.#register(token,{kind:"factory",factory});}
 registerSingleton(token,factory){return this.#register(token,{kind:"singleton",factory});}
 #register(token,entry){if(typeof token!=="string"||!token.trim())throw new TypeError("Service token must be a non-empty string.");if(entry.factory!==undefined&&typeof entry.factory!=="function")throw new TypeError("Service factory must be a function.");if(this.#registrations.has(token))throw new Error(`Service "${token}" is already registered.`);this.#registrations.set(token,entry);if(entry.kind==="value")this.#instances.set(token,entry.value);return this;}
 has(token){return this.#registrations.has(token);}
 resolve(token){if(this.#instances.has(token))return this.#instances.get(token);const entry=this.#registrations.get(token);if(!entry)throw new Error(`Service "${token}" is not registered.`);if(this.#resolving.includes(token))throw new Error(`Circular service dependency: ${[...this.#resolving,token].join(" -> ")}.`);this.#resolving.push(token);try{const instance=entry.factory(this);if(entry.kind==="singleton")this.#instances.set(token,instance);return instance;}finally{this.#resolving.pop();}}
 clearInstances(){this.#instances=new Map([...this.#registrations].filter(([,entry])=>entry.kind==="value").map(([token,entry])=>[token,entry.value]));}
}
