import { useState } from "react";
import { secureApiRequest } from "../../../lib/secureTransport.js";

export default function GitHubRepositorySelector({ onUseInChat }) {
  const [open, setOpen] = useState(false);
  const [repositories, setRepositories] = useState([]);
  const [repositoryPage, setRepositoryPage] = useState(1);
  const [repositoriesHasNextPage, setRepositoriesHasNextPage] = useState(false);
  const [selectedRepository, setSelectedRepository] = useState("");
  const [branches, setBranches] = useState([]);
  const [branchPage, setBranchPage] = useState(1);
  const [branchesHasNextPage, setBranchesHasNextPage] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState("");
  const [loadingRepositories, setLoadingRepositories] = useState(false);
  const [loadingBranches, setLoadingBranches] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const [readResult, setReadResult] = useState(null);

  const request = async (path, options = {}) => {
    const response = await secureApiRequest(path, options);
    if (response?.success !== true) throw new Error(response?.message || "GitHub request failed.");
    return response.data;
  };

  const loadRepositories = async (page = 1, append = false) => {
    setLoadingRepositories(true);
    setError("");
    try {
      const data = await request(`/ai/repositories/github?page=${page}&perPage=100`);
      setRepositories((current) => append ? [...current, ...(data.repositories || [])] : (data.repositories || []));
      setRepositoryPage(page);
      setRepositoriesHasNextPage(Boolean(data.hasNextPage));
      if (!append && data.repositories?.length && !selectedRepository) {
        const first = data.repositories[0];
        setSelectedRepository(first.fullName);
        await loadBranches(first, 1);
      }
    } catch (requestError) {
      setError(requestError.message || "GitHub repositories could not be loaded.");
    } finally {
      setLoadingRepositories(false);
    }
  };

  const loadBranches = async (repository, page = 1, append = false) => {
    if (!repository?.fullName) return;
    const [owner, repo] = repository.fullName.split("/");
    setLoadingBranches(true);
    setError("");
    try {
      const data = await request(`/ai/repositories/github/branches?owner=${encodeURIComponent(owner)}&repo=${encodeURIComponent(repo)}&page=${page}&perPage=100`);
      setBranches((current) => append ? [...current, ...(data.branches || [])] : (data.branches || []));
      setBranchPage(page);
      setBranchesHasNextPage(Boolean(data.hasNextPage));
      if (!append) {
        const preferred = repository.defaultBranch && data.branches?.some((branch) => branch.name === repository.defaultBranch)
          ? repository.defaultBranch
          : data.branches?.[0]?.name || "";
        setSelectedBranch(preferred);
      }
    } catch (requestError) {
      setError(requestError.message || "Repository branches could not be loaded.");
      if (!append) setBranches([]);
    } finally {
      setLoadingBranches(false);
    }
  };

  const handleOpen = async () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    setError("");
    if (nextOpen && repositories.length === 0) await loadRepositories(1, false);
  };

  const handleRepositoryChange = async (fullName) => {
    setSelectedRepository(fullName);
    setBranches([]);
    setSelectedBranch("");
    setReadResult(null);
    const repository = repositories.find((item) => item.fullName === fullName);
    if (repository) await loadBranches(repository, 1, false);
  };

  const handleRead = async () => {
    if (!selectedRepository || !selectedBranch) return;
    const [owner, repo] = selectedRepository.split("/");
    setReading(true);
    setError("");
    setReadResult(null);
    try {
      const data = await request("/ai/repositories/github/read", {
        method: "POST",
        body: { owner, repo, ref: selectedBranch },
      });
      setReadResult(data);
    } catch (requestError) {
      setError(requestError.message || "The selected repository branch could not be read.");
    } finally {
      setReading(false);
    }
  };

  const selectedRepo = repositories.find((item) => item.fullName === selectedRepository);

  return (
    <section className="w-full rounded-xl border border-emerald-800/50 bg-gray-900/70 p-3 text-sm text-gray-100">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-emerald-300">GitHub repository</p>
          <p className="text-xs text-gray-400">Read code from a repository and selected branch. Read-only access.</p>
        </div>
        <button type="button" onClick={handleOpen} className="rounded-lg border border-emerald-700 px-3 py-2 font-medium text-emerald-200 hover:bg-emerald-950">
          {open ? "Close" : "Choose repository"}
        </button>
      </div>

      {open && (
        <div className="mt-3 grid gap-3">
          <label className="grid gap-1">
            <span className="text-xs font-medium text-gray-300">Repository</span>
            <select value={selectedRepository} onChange={(event) => handleRepositoryChange(event.target.value)} disabled={loadingRepositories || repositories.length === 0} className="w-full rounded-lg border border-gray-700 bg-gray-950 px-3 py-2 text-sm">
              <option value="">{loadingRepositories ? "Loading repositories..." : "Select a repository"}</option>
              {repositories.map((repository) => (
                <option key={repository.id || repository.fullName} value={repository.fullName}>
                  {repository.fullName}{repository.archived ? " (archived)" : ""}
                </option>
              ))}
            </select>
          </label>

          {repositoriesHasNextPage && (
            <button type="button" disabled={loadingRepositories} onClick={() => loadRepositories(repositoryPage + 1, true)} className="justify-self-start rounded-lg border border-gray-700 px-3 py-1.5 text-xs hover:bg-gray-800 disabled:opacity-50">
              {loadingRepositories ? "Loading..." : "Load more repositories"}
            </button>
          )}

          <label className="grid gap-1">
            <span className="text-xs font-medium text-gray-300">Branch</span>
            <select value={selectedBranch} onChange={(event) => setSelectedBranch(event.target.value)} disabled={loadingBranches || branches.length === 0} className="w-full rounded-lg border border-gray-700 bg-gray-950 px-3 py-2 text-sm">
              <option value="">{loadingBranches ? "Loading branches..." : "Select a branch"}</option>
              {branches.map((branch) => <option key={branch.name} value={branch.name}>{branch.name}{branch.protected ? " · protected" : ""}</option>)}
            </select>
          </label>

          {branchesHasNextPage && (
            <button type="button" disabled={loadingBranches || !selectedRepository} onClick={() => loadBranches(selectedRepo, branchPage + 1, true)} className="justify-self-start rounded-lg border border-gray-700 px-3 py-1.5 text-xs hover:bg-gray-800 disabled:opacity-50">
              {loadingBranches ? "Loading..." : "Load more branches"}
            </button>
          )}

          {error && <p role="alert" className="rounded-lg border border-red-800/60 bg-red-950/30 px-3 py-2 text-red-300">{error}</p>}

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={!selectedRepository || !selectedBranch || reading || loadingBranches} onClick={handleRead} className="rounded-lg bg-emerald-700 px-4 py-2 font-semibold text-white hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-50">
              {reading ? "Reading branch..." : "Read selected branch"}
            </button>
            {selectedRepo?.defaultBranch && <span className="text-xs text-gray-400">Default branch: {selectedRepo.defaultBranch}</span>}
          </div>

          {readResult && (
            <div className="grid gap-2 rounded-lg border border-emerald-800/50 bg-gray-950/70 p-3">
              <p className="font-semibold text-emerald-300">Repository read completed</p>
              <p className="text-xs text-gray-300">
                {readResult.repository?.full_name || selectedRepository} · {readResult.ref || selectedBranch} · {readResult.summary?.includedFiles ?? readResult.files?.length ?? 0} files included
              </p>
              <div className="max-h-36 overflow-y-auto rounded-md bg-black/30 p-2 text-xs text-gray-300">
                {(readResult.files || []).slice(0, 30).map((file) => <p key={file.path} className="truncate">{file.path}</p>)}
                {(readResult.files || []).length > 30 && <p className="mt-1 text-gray-500">And {(readResult.files || []).length - 30} more files...</p>}
              </div>
              <button type="button" onClick={() => onUseInChat?.(readResult.text || `Please understand the GitHub repository ${selectedRepository} on branch ${selectedBranch}.`)} className="justify-self-start rounded-lg border border-emerald-700 px-3 py-2 font-medium text-emerald-200 hover:bg-emerald-950">
                Add repository context to chat
              </button>
              <p className="text-xs text-gray-500">Repository content will be placed in the chat composer. Review it before sending to Aether.</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
