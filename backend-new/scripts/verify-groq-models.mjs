import Groq from "groq-sdk";
import { GROQ_MODEL_CATALOG } from "../../external-setups/ai-providers/groq/catalog/model-catalog.js";

const apiKey = String(process.env.GROQ_API_KEY ?? "").trim();
if (!apiKey) {
  console.error("GROQ_API_KEY is missing. Set it in backend-new/.env; never paste it into chat.");
  process.exit(2);
}

const client = new Groq({ apiKey });
console.log("GroqCloud model access verification");
console.log("API key: [configured; value hidden]");
try {
  const response = await client.models.list();
  const available = new Set((response.data ?? []).filter((item) => item.active !== false).map((item) => item.id));
  let found = 0;
  let missing = 0;
  for (const model of GROQ_MODEL_CATALOG) {
    const ok = available.has(model.apiModelId);
    if (ok) found += 1;
    else missing += 1;
    console.log(`${model.key.padEnd(30)} | ${ok ? "AVAILABLE" : "NOT_IN_ACCOUNT_LIST"} | ${model.apiModelId}`);
  }
  console.log(`\nCatalogue entries: ${GROQ_MODEL_CATALOG.length}`);
  console.log(`Available to this API key: ${found}`);
  console.log(`Not listed for this API key: ${missing}`);
  console.log("This is an account model-inventory check, not a generation/audio quality test.");
  process.exit(missing > 0 ? 1 : 0);
} catch (error) {
  const message = String(error?.message ?? "Groq API request failed")
    .replaceAll(apiKey, "[REDACTED]")
    .replace(/gsk_[\w-]+/g, "[REDACTED]")
    .slice(0, 240);
  console.error(`Groq model inventory failed: ${error?.status ?? error?.code ?? "UNKNOWN"}: ${message}`);
  process.exit(1);
}
