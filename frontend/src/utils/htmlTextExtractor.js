const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_EXTRACTED_CHARACTERS = 50000;

export async function extractHtmlText(file) {
  if (!file || !/\.html?$/i.test(file.name || "")) throw new Error("Choose an .html or .htm document.");
  if (!Number.isSafeInteger(file.size) || file.size < 1 || file.size > MAX_FILE_BYTES) throw new Error("HTML file must be between 1 byte and 5 MB.");
  if (typeof DOMParser === "undefined" || typeof NodeFilter === "undefined") throw new Error("HTML extraction is not supported in this browser. Use a modern browser and retry.");

  const html = await file.text();
  if (!html.trim() || html.length > MAX_FILE_BYTES) throw new Error("HTML file is empty or exceeds the 5 MB limit.");
  const parsed = new DOMParser().parseFromString(html, "text/html");
  if (!parsed?.body) throw new Error("Unable to parse this HTML document.");

  parsed.querySelectorAll("script,style,noscript,template,iframe,object,embed,svg,canvas,form,button,input,select,textarea,meta,link,head").forEach((node) => node.remove());
  parsed.querySelectorAll("*").forEach((node) => {
    for (const attribute of [...node.attributes]) {
      if (/^on/i.test(attribute.name) || ["srcdoc", "href", "src", "xlink:href"].includes(attribute.name.toLowerCase())) node.removeAttribute(attribute.name);
    }
  });

  const output = [];
  const walker = parsed.createTreeWalker(parsed.body, NodeFilter.SHOW_TEXT);
  let current;
  while ((current = walker.nextNode())) {
    const value = current.nodeValue?.replace(/\s+/g, " ").trim();
    if (value) output.push(value);
  }
  const text = output.join(" ").replace(/\s+/g, " ").trim();
  if (!text) throw new Error("No readable text was found in this HTML document.");
  if (text.length > MAX_EXTRACTED_CHARACTERS) throw new Error("Extracted HTML text exceeds 50,000 characters. Split the document into smaller parts.");
  return text;
}
