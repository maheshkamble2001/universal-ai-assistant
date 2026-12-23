import { SaxesParser } from "saxes";

export function inspectStructuredJson(value) {
  const forbidden = new Set(["__proto__", "prototype", "constructor"]), stack = [{ value, depth: 1 }];
  let nodeCount = 0, objectCount = 0, arrayCount = 0, propertyCount = 0, maxDepth = 0;
  while (stack.length) {
    const current = stack.pop(); nodeCount += 1; maxDepth = Math.max(maxDepth, current.depth);
    if (nodeCount > 20_000) throw Object.assign(new Error("Structured data exceeds the 20,000 node limit."), { code: "CHAT_STRUCTURED_DATA_NODES_TOO_MANY", statusCode: 413 });
    if (current.depth > 30) throw Object.assign(new Error("Structured data nesting exceeds the 30-level limit."), { code: "CHAT_STRUCTURED_DATA_DEPTH_TOO_DEEP", statusCode: 413 });
    if (Array.isArray(current.value)) { arrayCount += 1; for (const child of current.value) stack.push({ value: child, depth: current.depth + 1 }); }
    else if (current.value && typeof current.value === "object") {
      objectCount += 1;
      for (const [key, child] of Object.entries(current.value)) {
        if (forbidden.has(key)) throw Object.assign(new Error("Structured data contains a prohibited property name."), { code: "CHAT_STRUCTURED_DATA_UNSAFE_KEY" });
        propertyCount += 1; stack.push({ value: child, depth: current.depth + 1 });
      }
    }
  }
  return { nodeCount, objectCount, arrayCount, propertyCount, maxDepth };
}
function inspectStructuredXml(xml) {
  let nodeCount = 0, attributeCount = 0, textCharacters = 0, depth = 0, maxDepth = 0, parseError = null;
  const parser = new SaxesParser({ xmlns: true });
  parser.on("doctype", () => { throw Object.assign(new Error("XML DOCTYPE declarations are not supported."), { code: "CHAT_STRUCTURED_XML_DOCTYPE_FORBIDDEN" }); });
  parser.on("opentag", (tag) => {
    depth += 1; maxDepth = Math.max(maxDepth, depth); nodeCount += 1; attributeCount += Object.keys(tag.attributes || {}).length;
    if (nodeCount > 20_000) throw Object.assign(new Error("XML exceeds the 20,000 element limit."), { code: "CHAT_STRUCTURED_DATA_NODES_TOO_MANY", statusCode: 413 });
    if (depth > 30) throw Object.assign(new Error("XML nesting exceeds the 30-level limit."), { code: "CHAT_STRUCTURED_DATA_DEPTH_TOO_DEEP", statusCode: 413 });
  });
  parser.on("closetag", () => { depth -= 1; });
  parser.on("text", (value) => { textCharacters += value.length; });
  parser.on("error", (error) => { parseError = error; });
  parser.write(xml).close();
  if (parseError || depth !== 0 || nodeCount === 0) throw Object.assign(new Error("XML is malformed or contains unsupported entities."), { code: "CHAT_STRUCTURED_XML_INVALID" });
  if (textCharacters > 100_000) throw Object.assign(new Error("XML text exceeds the 100,000 character limit."), { code: "CHAT_STRUCTURED_DATA_TEXT_TOO_LARGE", statusCode: 413 });
  return { nodeCount, attributeCount, textCharacters, maxDepth };
}

export { inspectStructuredJson, inspectStructuredXml };
