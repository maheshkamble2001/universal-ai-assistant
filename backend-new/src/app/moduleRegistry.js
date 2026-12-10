const FEATURE_ID=/^[a-z][a-z0-9-]*$/;
export function createModuleRegistry({catalog=[]}={}) {
  const allowed=new Set(catalog.map(item=>item.id));
  const modules=new Map();
  return Object.freeze({
    register(id,router) {
      if(typeof id!=="string"||!FEATURE_ID.test(id)) throw new TypeError("Feature id must be kebab-case.");
      if(allowed.size&&!allowed.has(id)) throw new Error(`Feature "${id}" is not declared in the module catalog.`);
      if(!router||typeof router!=="function") throw new TypeError(`Feature "${id}" must provide an Express router.`);
      if(modules.has(id)) throw new Error(`Feature "${id}" is already registered.`);
      modules.set(id,router);
      return this;
    },
    has(id){return modules.has(id);},
    get(id){return modules.get(id)??null;},
    list(){return [...modules.keys()];},
    mount(api,{basePath="/"}={}) {
      if(!api||typeof api.use!=="function") throw new TypeError("An Express router is required.");
      for(const [id,router] of modules) api.use(`${basePath.replace(/\/$/,"")}/${id}`,router);
      return api;
    }
  });
}
