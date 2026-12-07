import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { PROMPT_PROVIDER_SETUP_REGISTRY } from "./promptProviderSetupRegistry.js";

const execFileAsync = promisify(execFile);
const PYTHON_CANDIDATES = Object.freeze([
  process.env.PROMPT_AI_PYTHON,
  process.platform === "win32" ? "py" : "python3",
  "python",
].filter(Boolean));

async function findPythonRuntime() {
  for (const executable of [...new Set(PYTHON_CANDIDATES)]) {
    try {
      const { stdout } = await execFileAsync(executable, ["--version"], {
        timeout: 3000,
        windowsHide: true,
        maxBuffer: 1024 * 16,
      });
      return { available: true, executable, version: String(stdout || "").trim() || "available" };
    } catch (error) {
      // On Windows, the Python launcher can print its version to stderr.
      const version = String(error?.stderr || "").trim();
      if (version.startsWith("Python ")) {
        return { available: true, executable, version };
      }
    }
  }
  return { available: false, executable: null, version: null };
}

async function detectPythonModule(executable, moduleName) {
  try {
    const script = "import importlib.util,sys; sys.exit(0 if importlib.util.find_spec(sys.argv[1]) else 1)";
    await execFileAsync(executable, ["-c", script, moduleName], {
      timeout: 5000,
      windowsHide: true,
      maxBuffer: 1024 * 16,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Read-only setup scan. Does not install packages, download models, call remote
 * services, change environment files, or return secret values.
 */
export async function scanPromptProviderSetups() {
  const python = await findPythonRuntime();
  const setups = await Promise.all(PROMPT_PROVIDER_SETUP_REGISTRY.map(async (entry) => {
    let installed = false;
    let runtimeAvailable = true;
    let scanStatus = "SCANNED";

    if (entry.setupKind === "BUILT_IN") {
      installed = true;
    } else if (entry.runtime === "python") {
      runtimeAvailable = python.available;
      if (python.available) {
        installed = await detectPythonModule(python.executable, entry.pythonModule);
      } else {
        scanStatus = "RUNTIME_NOT_FOUND";
      }
    }

    return {
      id: entry.id,
      name: entry.name,
      category: entry.category,
      setupKind: entry.setupKind,
      purpose: [...entry.purpose],
      runtime: entry.runtime,
      dependencies: [...entry.dependencies],
      pythonDistribution: entry.pythonDistribution ?? null,
      pythonModule: entry.pythonModule ?? null,
      model: entry.model ?? null,
      tokenCost: entry.tokenCost,
      officialUrl: entry.officialUrl ?? null,
      status: {
        runtimeAvailable,
        installed,
        configured: false,
        connectionTested: false,
        enabled: false,
      },
      scanStatus,
      notes: entry.notes,
    };
  }));

  return {
    scanMode: "read-only",
    setups,
    summary: {
      total: setups.length,
      installed: setups.filter((item) => item.status.installed).length,
      notInstalled: setups.filter((item) => item.scanStatus === "SCANNED" && !item.status.installed).length,
      runtimeUnavailable: setups.filter((item) => item.scanStatus === "RUNTIME_NOT_FOUND").length,
    },
    runtime: {
      pythonAvailable: python.available,
      pythonVersion: python.version,
      // Executable path is intentionally not returned.
    },
    scannedAt: new Date().toISOString(),
    safety: {
      installedPackages: false,
      downloadedModels: false,
      madeNetworkRequests: false,
      changedConfiguration: false,
      secretValuesReturned: false,
    },
  };
}
