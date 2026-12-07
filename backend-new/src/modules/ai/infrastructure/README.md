# ai / infrastructure

Provider-neutral AI orchestration, profile resolution and task routing.

Implement this layer according to `backend-new/ARCHITECTURE.md`. Do not import private files from sibling modules. Inventory existing behavior and contracts before migration.


## Prompt AI setup inventory

- `promptProviderSetupRegistry.js` declares the supported prompt setup engines.
- `promptProviderSetupScanner.js` performs read-only local runtime/package detection.
- Current setups: built-in deterministic prompt builder, Microsoft LLMLingua-2, and DSPy.
- The scanner does not install Python packages or download model weights.
- A discovered setup is not automatically configured, enabled, selected, or used for inference.
- Prompt generation, compression execution, provider selection, API routes, persistence, and token analytics are later implementation phases.

LLMLingua-2 is a local compression model and may require substantial Python/ML dependencies and model downloads. DSPy is an offline prompt-program optimization framework; optimization runs can consume tokens through whichever language model is configured for that run. Neither should be described as guaranteed token savings until evaluated against representative project prompts.
