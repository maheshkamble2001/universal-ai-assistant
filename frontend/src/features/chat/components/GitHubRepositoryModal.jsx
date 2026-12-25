import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { GitBranch, FolderGit2, LoaderCircle, RefreshCw, Search, X } from "lucide-react";
import { secureApiRequest } from "../../../lib/secureTransport.js";

export default function GitHubRepositoryModal({ onUseInChat, disabled = false }) {
  const [open, setOpen] = useState(false);
  const [repositories, setRepositories] = useState([]);
  const [branches, setBranches] = useState([]);
  const [selectedRepository, setSelectedRepository] = useState("");
  const [selectedBranch, setSelectedBranch] = useState("");
  const [readResult, setReadResult] = useState(null);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [repositorySearch, setRepositorySearch] = useState("");
  const [fileSearch, setFileSearch] = useState("");
  const [loadingRepositories, setLoadingRepositories] = useState(false);
  const [loadingBranches, setLoadingBranches] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");

  const request = async (url, options = {}) => {
    const result = await secureApiRequest(url, options);
    if (result?.success !== true) throw new Error(result?.message || "GitHub request failed.");
    return result.data;
  };

  const visibleRepositories = useMemo(() => {
    const query = repositorySearch.trim().toLowerCase();
    return query ? repositories.filter((item) => String(item.fullName || "").toLowerCase().includes(query)) : repositories;
  }, [repositories, repositorySearch]);

  const visibleFiles = useMemo(() => {
    const query = fileSearch.trim().toLowerCase();
    const files = readResult?.files || [];
    return query ? files.filter((file) => file.path.toLowerCase().includes(query)) : files;
  }, [readResult, fileSearch]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  async function loadRepositories() {
    setLoadingRepositories(true);
    setError("");
    try {
      const data = await request("/ai/repositories/github?page=1&perPage=100");
      const items = Array.isArray(data?.repositories) ? data.repositories : [];
      setRepositories(items);
      if (items.length) {
        const current = items.find((item) => item.fullName === selectedRepository);
        const first = current || items[0];
        setSelectedRepository(first.fullName);
        await loadBranches(first.fullName, first.defaultBranch);
      } else {
        setSelectedRepository("");
        setBranches([]);
        setSelectedBranch("");
      }
    } catch (requestError) {
      setError(requestError.message || "GitHub repositories could not be loaded.");
    } finally {
      setLoadingRepositories(false);
    }
  }

  async function loadBranches(fullName, preferredBranch = "") {
    if (!fullName) return;
    const [owner, ...repoParts] = fullName.split("/");
    const repo = repoParts.join("/");
    setLoadingBranches(true);
    setError("");
    setBranches([]);
    setSelectedBranch("");
    setReadResult(null);
    setSelectedFiles([]);
    try {
      const data = await request(`/ai/repositories/github/branches?owner=${encodeURIComponent(owner)}&repo=${encodeURIComponent(repo)}&page=1&perPage=100`);
      const items = Array.isArray(data?.branches) ? data.branches : [];
      setBranches(items);
      const preferred = items.some((branch) => branch.name === preferredBranch)
        ? preferredBranch
        : items[0]?.name || "";
      setSelectedBranch(preferred);
    } catch (requestError) {
      setError(requestError.message || "Repository branches could not be loaded.");
    } finally {
      setLoadingBranches(false);
    }
  }

  async function openModal() {
    setOpen(true);
    if (!repositories.length) await loadRepositories();
  }

  async function handleRepositoryChange(fullName) {
    setSelectedRepository(fullName);
    const repository = repositories.find((item) => item.fullName === fullName);
    await loadBranches(fullName, repository?.defaultBranch || "");
  }

  async function readSelectedBranch() {
    if (!selectedRepository || !selectedBranch) return;
    const [owner, ...repoParts] = selectedRepository.split("/");
    setReading(true);
    setError("");
    setReadResult(null);
    setSelectedFiles([]);
    try {
      const data = await request("/ai/repositories/github/read", {
        method: "POST",
        body: { owner, repo: repoParts.join("/"), ref: selectedBranch },
      });
      const files = Array.isArray(data?.files) ? data.files : [];
      setReadResult(data);
      setSelectedFiles(files.map((file) => file.path));
      if (!files.length) setError("No supported text/code files were found in this branch.");
    } catch (requestError) {
      setError(requestError.message || "The selected repository branch could not be read.");
    } finally {
      setReading(false);
    }
  }

  function toggleFile(path) {
    setSelectedFiles((current) => current.includes(path)
      ? current.filter((item) => item !== path)
      : [...current, path]);
  }

  function addSelectedFilesToChat() {
    if (!readResult || selectedFiles.length === 0) return;
    const selected = readResult.files.filter((file) => selectedFiles.includes(file.path));
    const sections = selected.map((file) => `\n\n===== FILE: ${file.path} =====\n${file.text}`).join("");
    const context = [
      "Please understand and help me with this GitHub repository code.",
      `Repository: ${readResult.repository?.full_name || selectedRepository}`,
      `Branch: ${readResult.ref || selectedBranch}`,
      `Selected files: ${selected.length}`,
      selected.map((file) => file.path).join("\n"),
      "Repository file contents:",
      sections,
    ].join("\n");
    onUseInChat?.(context);
    setOpen(false);
  }

  if (typeof document === "undefined") return (
    <button type="button" disabled={disabled} className="chat-composer-action" onClick={openModal}>
      <GitBranch size={17} aria-hidden="true" /> GitHub
    </button>
  );

  return (
    <>
      <button
        type="button"
        onClick={openModal}
        disabled={disabled}
        title="Read code from a GitHub repository"
        aria-label="Choose GitHub repository"
        className="chat-composer-action inline-flex items-center gap-2 px-3 text-xs font-semibold text-emerald-300"
      >
        <GitBranch size={17} aria-hidden="true" />
        <span>GitHub</span>
      </button>

      {open && createPortal(
        <div
          className="fixed inset-0 z-[10002] flex items-center justify-center overflow-y-auto bg-black/75 p-2 backdrop-blur-sm sm:p-4"
          role="presentation"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="github-repository-modal-title"
            className="my-auto flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-emerald-800/60 bg-gray-950 text-gray-100 shadow-2xl"
          >
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-800 bg-gray-900/90 px-4 py-3 sm:px-5">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-700/50 bg-emerald-950/50 text-emerald-300"><GitBranch size={20} /></span>
                <div className="min-w-0">
                  <h2 id="github-repository-modal-title" className="text-sm font-semibold sm:text-base">Connect GitHub repository</h2>
                  <p className="text-[11px] text-gray-400 sm:text-xs">Select a repository, branch and code files for Aether.</p>
                </div>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close GitHub repository modal" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-gray-700 text-gray-400 transition hover:bg-gray-800 hover:text-white"><X size={18} /></button>
            </header>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
              <label className="grid gap-1.5">
                <span className="text-xs font-medium text-gray-300">Search repositories</span>
                <div className="relative">
                  <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                  <input value={repositorySearch} onChange={(event) => setRepositorySearch(event.target.value)} placeholder="Filter by repository name..." className="w-full rounded-xl border border-gray-700 bg-gray-900 py-2.5 pl-9 pr-3 text-sm text-gray-100 outline-none placeholder:text-gray-600 focus:border-emerald-700" />
                </div>
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid min-w-0 gap-1.5">
                  <span className="flex items-center gap-2 text-xs font-medium text-gray-300"><FolderGit2 size={14} /> Repository</span>
                  <select value={selectedRepository} onChange={(event) => handleRepositoryChange(event.target.value)} disabled={loadingRepositories || repositories.length === 0} className="w-full rounded-xl border border-gray-700 bg-gray-900 px-3 py-2.5 text-sm text-gray-100 outline-none focus:border-emerald-600 disabled:opacity-50">
                    <option value="">{loadingRepositories ? "Loading repositories..." : "Select repository"}</option>
                    {visibleRepositories.map((repository) => <option key={repository.id || repository.fullName} value={repository.fullName}>{repository.fullName}{repository.archived ? " (archived)" : ""}</option>)}
                  </select>
                </label>
                <label className="grid min-w-0 gap-1.5">
                  <span className="flex items-center gap-2 text-xs font-medium text-gray-300"><GitBranch size={14} /> Branch</span>
                  <select value={selectedBranch} onChange={(event) => { setSelectedBranch(event.target.value); setReadResult(null); setSelectedFiles([]); }} disabled={loadingBranches || branches.length === 0} className="w-full rounded-xl border border-gray-700 bg-gray-900 px-3 py-2.5 text-sm text-gray-100 outline-none focus:border-emerald-600 disabled:opacity-50">
                    <option value="">{loadingBranches ? "Loading branches..." : "Select branch"}</option>
                    {branches.map((branch) => <option key={branch.name} value={branch.name}>{branch.name}{branch.protected ? " · protected" : ""}</option>)}
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-gray-500">Only repository content is read. No GitHub files are changed.</p>
                <button type="button" onClick={loadRepositories} disabled={loadingRepositories || reading} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-700 px-3 py-2 text-xs text-gray-300 transition hover:bg-gray-800 disabled:opacity-50">
                  {loadingRepositories ? <LoaderCircle size={14} className="animate-spin" /> : <RefreshCw size={14} />} Refresh
                </button>
              </div>

              {error && <p role="alert" className="rounded-xl border border-rose-800/60 bg-rose-950/30 px-3 py-2.5 text-xs text-rose-300">{error}</p>}

              <button type="button" onClick={readSelectedBranch} disabled={!selectedRepository || !selectedBranch || loadingBranches || reading} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-45">
                {reading ? <><LoaderCircle size={16} className="animate-spin" /> Reading repository...</> : <><GitBranch size={16} /> Read selected branch</>}
              </button>

              {readResult && (
                <section className="overflow-hidden rounded-xl border border-emerald-800/50 bg-gray-900/60">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-800 px-3 py-3">
                    <div>
                      <p className="text-sm font-semibold text-emerald-300">{readResult.repository?.full_name || selectedRepository}</p>
                      <p className="mt-0.5 text-[11px] text-gray-400">{readResult.ref || selectedBranch} · {readResult.summary?.includedFiles ?? readResult.files?.length ?? 0} files read · {selectedFiles.length} selected</p>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setSelectedFiles((readResult.files || []).map((file) => file.path))} className="rounded-md border border-gray-700 px-2 py-1.5 text-[11px] text-gray-300 hover:bg-gray-800">Select all</button>
                      <button type="button" onClick={() => setSelectedFiles([])} className="rounded-md border border-gray-700 px-2 py-1.5 text-[11px] text-gray-300 hover:bg-gray-800">Clear</button>
                    </div>
                  </div>
                  <div className="border-b border-gray-800 p-2.5">
                    <div className="relative">
                      <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                      <input value={fileSearch} onChange={(event) => setFileSearch(event.target.value)} placeholder="Search repository files..." className="w-full rounded-lg border border-gray-700 bg-gray-950 py-2 pl-9 pr-3 text-xs text-gray-100 outline-none placeholder:text-gray-600 focus:border-emerald-700" />
                    </div>
                  </div>
                  <div className="max-h-64 overflow-y-auto p-2">
                    {visibleFiles.map((file) => (
                      <label key={file.path} className="flex cursor-pointer items-start gap-2 rounded-lg px-2 py-2 text-xs text-gray-300 hover:bg-gray-800/70">
                        <input type="checkbox" checked={selectedFiles.includes(file.path)} onChange={() => toggleFile(file.path)} className="mt-0.5 accent-emerald-500" />
                        <span className="min-w-0 flex-1 break-all">{file.path}</span>
                        <span className="shrink-0 text-[10px] text-gray-600">{Math.max(1, Math.ceil((file.sizeBytes || 0) / 1024))} KB</span>
                      </label>
                    ))}
                    {!visibleFiles.length && <p className="px-2 py-5 text-center text-xs text-gray-500">No matching files.</p>}
                  </div>
                  {readResult.summary?.wasTruncated && <p className="border-t border-amber-900/50 bg-amber-950/20 px-3 py-2 text-[11px] text-amber-300">Some repository content was skipped or truncated to stay within safe reading limits.</p>}
                </section>
              )}
            </div>

            <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-gray-800 bg-gray-900/80 px-4 py-3 sm:px-5">
              <span className="text-[11px] text-gray-500">Review selected files before sending them to Aether.</span>
              <button type="button" onClick={addSelectedFilesToChat} disabled={!readResult || selectedFiles.length === 0 || reading} className="rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-40">
                Add {selectedFiles.length ? selectedFiles.length + " files" : "to chat"}
              </button>
            </footer>
          </section>
        </div>,
        document.body
      )}
    </>
  );
}
