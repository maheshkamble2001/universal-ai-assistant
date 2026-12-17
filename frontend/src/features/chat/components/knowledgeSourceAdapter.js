const MAX_SOURCES = 12;
function inferSourceType(fileName = "") {
  const extension = String(fileName).split(".").pop().toLowerCase();
  if (["html","htm","xhtml","mhtml","mht"].includes(extension)) return "WEBPAGE";
  if (["js","jsx","ts","tsx","py","java","c","cpp","cs","go","rs","php","rb","sql","prisma","graphql","sh","ps1"].includes(extension)) return "CODE";
  if (["eml","msg"].includes(extension)) return "EMAIL";
  if (["txt","md","markdown","log","yaml","yml","tex","rtf","odt"].includes(extension)) return "TEXT";
  return "DOCUMENT";
}
/** Adapts extracted attachment text only; binary payloads are never decoded as text. */
export function createKnowledgeSourceOptions({ documents = [], htmlDocuments = [], textDocuments = [] } = {}) {
  const candidates = [
    ...documents.map((item) => ({ item, text: item?.extractedText })),
    ...htmlDocuments.map((item) => ({ item, text: item?.extractedText })),
    ...textDocuments.map((item) => ({ item, text: item?.textContent })),
  ];
  const seen = new Set();
  return candidates.filter(({ item, text }) => item && typeof text === "string" && text.trim())
    .map(({ item, text }) => {
      const title = String(item.fileName || "Untitled source");
      const id = title + ":" + text.length + ":" + text.slice(0, 64);
      if (seen.has(id)) return null;
      seen.add(id);
      return Object.freeze({ id, title, sourceType: inferSourceType(title), sourceText: text.trim(), characterCount: text.length, supported: text.length <= 60000 });
    }).filter(Boolean).slice(0, MAX_SOURCES);
}
