/**
 * Curated AI service catalogue used as discovery metadata only.
 *
 * A catalogue entry does NOT mean the provider is configured, integrated,
 * reachable, compatible, enabled, or approved for runtime use.
 * Project scanning must verify each setup independently.
 */
export const AI_PROVIDER_CATALOGUE_VERSION = "1.0.0";

export const AI_PROVIDER_CATALOGUE = Object.freeze([
  { slug: "google-gemini", name: "Google Gemini", category: "llm", providerKind: "hosted_api", capabilities: ["chat", "reasoning", "multimodal", "embeddings"], aliases: ["Gemini", "Google AI"] },
  { slug: "openai", name: "OpenAI", category: "llm", providerKind: "hosted_api", capabilities: ["chat", "reasoning", "multimodal", "image-generation", "audio", "embeddings"], aliases: ["ChatGPT", "OpenAI API"] },
  { slug: "anthropic-claude", name: "Anthropic Claude", category: "llm", providerKind: "hosted_api", capabilities: ["chat", "reasoning", "coding", "vision"], aliases: ["Claude", "Anthropic"] },
  { slug: "azure-ai", name: "Microsoft Azure AI", category: "cloud-ai-platform", providerKind: "cloud_platform", capabilities: ["chat", "model-hosting", "embeddings", "speech", "vision"], aliases: ["Azure OpenAI", "Azure AI Foundry"] },
  { slug: "amazon-bedrock", name: "Amazon Bedrock", category: "cloud-ai-platform", providerKind: "cloud_platform", capabilities: ["chat", "model-hosting", "embeddings", "multimodal"], aliases: ["AWS Bedrock"] },
  { slug: "mistral-ai", name: "Mistral AI", category: "llm", providerKind: "hosted_api", capabilities: ["chat", "reasoning", "coding", "embeddings"], aliases: ["Mistral"] },
  { slug: "deepseek", name: "DeepSeek", category: "llm", providerKind: "hosted_api", capabilities: ["chat", "reasoning", "coding"], aliases: ["DeepSeek API"] },
  { slug: "xai", name: "xAI", category: "llm", providerKind: "hosted_api", capabilities: ["chat", "reasoning"], aliases: ["Grok"] },
  { slug: "cohere", name: "Cohere", category: "llm", providerKind: "hosted_api", capabilities: ["chat", "embeddings", "reranking"], aliases: ["Cohere API"] },
  { slug: "ai21-labs", name: "AI21 Labs", category: "llm", providerKind: "hosted_api", capabilities: ["chat", "reasoning"], aliases: ["AI21"] },
  { slug: "meta-llama", name: "Meta Llama", category: "model-ecosystem", providerKind: "model_ecosystem", capabilities: ["chat", "reasoning", "coding", "local-inference"], aliases: ["Llama", "Llama 3"] },
  { slug: "alibaba-qwen", name: "Alibaba Qwen", category: "model-ecosystem", providerKind: "model_ecosystem", capabilities: ["chat", "reasoning", "coding", "multimodal"], aliases: ["Qwen", "通义千问"] },
  { slug: "microsoft-phi", name: "Microsoft Phi", category: "model-ecosystem", providerKind: "model_ecosystem", capabilities: ["chat", "reasoning", "local-inference"], aliases: ["Phi", "Phi-3", "Phi-4"] },
  { slug: "hugging-face", name: "Hugging Face", category: "model-platform", providerKind: "model_platform", capabilities: ["model-discovery", "inference", "embeddings"], aliases: ["HuggingFace", "HF"] },
  { slug: "databricks", name: "Databricks", category: "cloud-ai-platform", providerKind: "cloud_platform", capabilities: ["model-serving", "chat", "embeddings"], aliases: ["Mosaic AI"] },
  { slug: "ibm-watsonx", name: "IBM watsonx", category: "cloud-ai-platform", providerKind: "cloud_platform", capabilities: ["chat", "model-hosting", "embeddings"], aliases: ["watsonx.ai"] },
  { slug: "nvidia-nim", name: "NVIDIA NIM", category: "inference-platform", providerKind: "inference_platform", capabilities: ["model-serving", "chat", "embeddings"], aliases: ["NVIDIA Inference Microservices"] },
  { slug: "zhipu-glm", name: "Zhipu AI / GLM", category: "llm", providerKind: "hosted_api", capabilities: ["chat", "reasoning", "coding"], aliases: ["Z.ai", "GLM"] },
  { slug: "moonshot-kimi", name: "Moonshot AI / Kimi", category: "llm", providerKind: "hosted_api", capabilities: ["chat", "reasoning", "long-context"], aliases: ["Moonshot AI", "Kimi"] },
  { slug: "minimax", name: "MiniMax", category: "llm", providerKind: "hosted_api", capabilities: ["chat", "audio", "video"], aliases: ["MiniMax API"] },
  { slug: "groq", name: "Groq", category: "inference-platform", providerKind: "inference_platform", capabilities: ["chat", "fast-inference"], aliases: ["GroqCloud"] },
  { slug: "cerebras", name: "Cerebras", category: "inference-platform", providerKind: "inference_platform", capabilities: ["chat", "fast-inference"], aliases: ["Cerebras Inference"] },
  { slug: "together-ai", name: "Together AI", category: "inference-platform", providerKind: "inference_platform", capabilities: ["chat", "model-hosting", "embeddings"], aliases: ["Together"] },
  { slug: "fireworks-ai", name: "Fireworks AI", category: "inference-platform", providerKind: "inference_platform", capabilities: ["chat", "model-hosting", "embeddings"], aliases: ["Fireworks"] },
  { slug: "openrouter", name: "OpenRouter", category: "ai-gateway", providerKind: "gateway", capabilities: ["chat", "multi-provider-routing"], aliases: ["OpenRouter API"] },
  { slug: "replicate", name: "Replicate", category: "model-platform", providerKind: "model_platform", capabilities: ["model-hosting", "image-generation", "audio", "video"], aliases: ["Replicate API"] },
  { slug: "sambanova", name: "SambaNova", category: "inference-platform", providerKind: "inference_platform", capabilities: ["chat", "fast-inference"], aliases: ["SambaNova Cloud"] },
  { slug: "novita-ai", name: "Novita AI", category: "inference-platform", providerKind: "inference_platform", capabilities: ["chat", "model-hosting"], aliases: ["Novita"] },
  { slug: "deepinfra", name: "DeepInfra", category: "inference-platform", providerKind: "inference_platform", capabilities: ["chat", "model-hosting", "embeddings"], aliases: ["DeepInfra API"] },
  { slug: "baseten", name: "Baseten", category: "model-platform", providerKind: "model_platform", capabilities: ["model-serving", "model-hosting"], aliases: ["Baseten Truss"] },
  { slug: "ollama", name: "Ollama", category: "local-ai-runtime", providerKind: "local_runtime", capabilities: ["local-inference", "chat", "embeddings"], aliases: ["Ollama API"] },
  { slug: "lm-studio", name: "LM Studio", category: "local-ai-runtime", providerKind: "local_runtime", capabilities: ["local-inference", "chat", "embeddings"], aliases: ["LM Studio Server"] },
  { slug: "llama-cpp", name: "llama.cpp", category: "local-ai-runtime", providerKind: "local_runtime", capabilities: ["local-inference", "chat", "embeddings"], aliases: ["llama.cpp server", "llama-cpp-python"] },
  { slug: "localai", name: "LocalAI", category: "local-ai-runtime", providerKind: "local_runtime", capabilities: ["local-inference", "chat", "image-generation", "audio", "embeddings"], aliases: ["LocalAI API"] },
  { slug: "vllm", name: "vLLM", category: "local-ai-runtime", providerKind: "local_runtime", capabilities: ["local-inference", "model-serving", "chat"], aliases: ["vLLM OpenAI-compatible server"] },
  { slug: "jan", name: "Jan", category: "local-ai-runtime", providerKind: "local_runtime", capabilities: ["local-inference", "chat"], aliases: ["Jan AI"] },
  { slug: "gpt4all", name: "GPT4All", category: "local-ai-runtime", providerKind: "local_runtime", capabilities: ["local-inference", "chat"], aliases: ["Nomic GPT4All"] },
  { slug: "koboldcpp", name: "KoboldCpp", category: "local-ai-runtime", providerKind: "local_runtime", capabilities: ["local-inference", "chat"], aliases: ["Kobold CPP"] },
  { slug: "hugging-face-tgi", name: "Hugging Face TGI", category: "model-serving", providerKind: "model_server", capabilities: ["model-serving", "chat"], aliases: ["Text Generation Inference", "TGI"] },
  { slug: "mlx", name: "Apple MLX", category: "local-ai-runtime", providerKind: "local_runtime", capabilities: ["local-inference", "model-serving"], aliases: ["MLX LM"] },
  { slug: "perplexity", name: "Perplexity", category: "ai-search", providerKind: "hosted_api", capabilities: ["chat", "web-search", "citations"], aliases: ["Perplexity API"] },
  { slug: "tavily", name: "Tavily", category: "ai-search", providerKind: "search_api", capabilities: ["web-search", "research"], aliases: ["Tavily Search"] },
  { slug: "voyage-ai", name: "Voyage AI", category: "embeddings", providerKind: "embedding_api", capabilities: ["embeddings", "reranking"], aliases: ["Voyage"] },
  { slug: "jina-ai", name: "Jina AI", category: "embeddings", providerKind: "embedding_api", capabilities: ["embeddings", "reranking"], aliases: ["Jina Embeddings"] },
  { slug: "pinecone", name: "Pinecone", category: "vector-database", providerKind: "vector_database", capabilities: ["vector-storage", "vector-search"], aliases: ["Pinecone Vector Database"] },
  { slug: "weaviate", name: "Weaviate", category: "vector-database", providerKind: "vector_database", capabilities: ["vector-storage", "vector-search"], aliases: ["Weaviate Cloud"] },
  { slug: "qdrant", name: "Qdrant", category: "vector-database", providerKind: "vector_database", capabilities: ["vector-storage", "vector-search"], aliases: ["Qdrant Cloud"] },
  { slug: "elevenlabs", name: "ElevenLabs", category: "voice-ai", providerKind: "voice_api", capabilities: ["text-to-speech", "speech-to-speech", "voice-cloning"], aliases: ["Eleven Labs"] },
  { slug: "deepgram", name: "Deepgram", category: "speech-ai", providerKind: "speech_api", capabilities: ["speech-to-text", "audio-intelligence"], aliases: ["Deepgram API"] },
  { slug: "assemblyai", name: "AssemblyAI", category: "speech-ai", providerKind: "speech_api", capabilities: ["speech-to-text", "audio-intelligence"], aliases: ["Assembly AI"] },
]);

export function getAIProviderCatalogueEntry(slug) {
  return AI_PROVIDER_CATALOGUE.find((provider) => provider.slug === slug) ?? null;
}
