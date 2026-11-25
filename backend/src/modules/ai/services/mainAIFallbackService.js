const GREETING_PATTERN = /^(hi|hello|hey|namaskar|नमस्कार|नमस्ते|हॅलो|हाय)[!.?\\s]*$/iu;
const MATH_PATTERN = /^\\s*(-?\\d+(?:\\.\\d+)?)\\s*([+*/-])\\s*(-?\\d+(?:\\.\\d+)?)\\s*[?=]?\\s*$/;

function getLanguage(message, requested) {
  if (["mr", "hi", "en"].includes(requested)) return requested;
  if (/[\\u0900-\\u097F]/u.test(message)) return "mr";
  return "en";
}

function extractPublishedExcerpts(knowledgeContext) {
  if (typeof knowledgeContext !== "string") return [];
  const marker = "Published knowledge excerpts (JSON):";
  const index = knowledgeContext.lastIndexOf(marker);
  if (index < 0) return [];
  try {
    const parsed = JSON.parse(knowledgeContext.slice(index + marker.length).trim());
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, 3).filter((item) =>
      item && typeof item.content === "string" && item.content.trim()
    ).map((item) => ({
      document: typeof item.document === "string" ? item.document.slice(0, 120) : "Published knowledge",
      content: item.content.trim().slice(0, 900),
    }));
  } catch {
    return [];
  }
}

function calculate(message) {
  const match = message.match(MATH_PATTERN);
  if (!match) return null;
  const left = Number(match[1]);
  const right = Number(match[3]);
  let value;
  if (match[2] === "+") value = left + right;
  if (match[2] === "-") value = left - right;
  if (match[2] === "*") value = left * right;
  if (match[2] === "/") {
    if (right === 0) return { error: true };
    value = left / right;
  }
  if (!Number.isFinite(value)) return null;
  return Number(value.toPrecision(12)).toString();
}

export function createMainAIFallbackResponse({
  message, responseLanguage = "auto", knowledgeContext = "", reason = "PROVIDER_UNAVAILABLE",
} = {}) {
  const language = getLanguage(String(message || ""), responseLanguage);
  const text = typeof message === "string" ? message.trim() : "";
  const calculation = calculate(text);
  const excerpts = extractPublishedExcerpts(knowledgeContext);

  let reply;
  let fallbackMode;
  if (calculation?.error) {
    reply = language === "mr" ? "शून्याने भागाकार करता येत नाही." : language === "hi" ? "शून्य से भाग नहीं किया जा सकता।" : "Division by zero is undefined.";
    fallbackMode = "INTERNAL_CALCULATOR";
  } else if (calculation !== null) {
    reply = language === "mr" ? "उत्तर: " + calculation : language === "hi" ? "उत्तर: " + calculation : "Answer: " + calculation;
    fallbackMode = "INTERNAL_CALCULATOR";
  } else if (GREETING_PATTERN.test(text)) {
    reply = language === "mr"
      ? "नमस्कार! Main AI Core उपलब्ध आहे. सध्या बाह्य AI Providers उपलब्ध नसल्यास मी मर्यादित अंतर्गत कार्ये आणि प्रकाशित Knowledge तपासू शकतो."
      : language === "hi"
        ? "नमस्ते! Main AI Core उपलब्ध है। बाहरी AI Providers अनुपलब्ध होने पर मैं सीमित आंतरिक कार्य और प्रकाशित Knowledge देख सकता हूँ।"
        : "Hello! The Main AI Core is available. If external AI providers are unavailable, I can still perform limited internal tasks and search published knowledge.";
    fallbackMode = "INTERNAL_ASSISTANT";
  } else if (excerpts.length) {
    const heading = language === "mr"
      ? "बाह्य AI Provider उपलब्ध नसल्यामुळे खालील उत्तर प्रकाशित Knowledge मधील उपलब्ध उताऱ्यांवर आधारित आहे:"
      : language === "hi"
        ? "बाहरी AI Provider उपलब्ध नहीं है। नीचे दिया गया उत्तर प्रकाशित Knowledge के उपलब्ध अंशों पर आधारित है:"
        : "External AI providers are unavailable. The following is an extractive answer from the available published knowledge:";
    reply = heading + "\n\n" + excerpts.map((item, index) =>
      (index + 1) + ". " + item.document + "\n" + item.content
    ).join("\n\n") + (language === "mr" ? "\n\nही माहिती उताऱ्यांमधून घेतली आहे; ती स्वतंत्र AI विश्लेषण नाही." : "\n\nThis is an extract, not an independently generated AI analysis.");
    fallbackMode = "PUBLISHED_KNOWLEDGE_EXTRACTIVE";
  } else {
    reply = language === "mr"
      ? "तुझी विनंती Main AI ने स्वीकारली आहे, पण सध्या कोणताही External AI Provider उपलब्ध नाही. अंतर्गत fallback चालू आहे; मात्र स्वतंत्र भाषा-मॉडेल उपलब्ध नसल्यामुळे या प्रश्नाचे विश्वासार्ह पूर्ण उत्तर तयार करू शकत नाही. कृपया Provider पुन्हा उपलब्ध झाल्यावर प्रयत्न कर किंवा Admin कडून स्वतंत्र Local Model Runtime configure करून घे."
      : language === "hi"
        ? "Main AI ने आपका अनुरोध स्वीकार किया है, लेकिन अभी कोई External AI Provider उपलब्ध नहीं है। आंतरिक fallback सक्रिय है; स्वतंत्र भाषा मॉडल के बिना मैं इस प्रश्न का विश्वसनीय पूर्ण उत्तर नहीं बना सकता।"
        : "Main AI accepted your request, but no external AI provider is currently available. The internal fallback is active; without an independent language model, I cannot reliably generate a complete answer to this question. Retry when a provider is available or ask the Master Admin to configure a local model runtime.";
    fallbackMode = "DEGRADED_TRANSPARENT";
  }

  return {
    provider: "Universal AI Assistant — Main AI",
    model: "internal-fallback-v1",
    reply,
    fallbackMode,
    fallbackReason: reason,
    limitations: fallbackMode === "DEGRADED_TRANSPARENT"
      ? ["No independent language model is configured in this runtime.", "General reasoning and open-ended generation are unavailable in degraded mode."]
      : [],
  };
}
