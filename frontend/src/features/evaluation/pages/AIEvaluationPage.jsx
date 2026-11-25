import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../../lib/apiClient';
import AdminPageContainer from '../../../components/common/AdminPageContainer';
import PageHeader from '../../../components/common/PageHeader';

function Notice({ notice }) {
  if (!notice) return null;
  return <div role='status' className={`rounded-lg border p-3 text-sm ${notice.type === 'error' ? 'border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-300' : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'}`}>{notice.message}</div>;
}

export default function AIEvaluationPage() {
  const [datasets, setDatasets] = useState([]);
  const [providers, setProviders] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [selected, setSelected] = useState(null);
  const [runDetail, setRunDetail] = useState(null);
  const [datasetName, setDatasetName] = useState('');
  const [datasetDescription, setDatasetDescription] = useState('');
  const [prompt, setPrompt] = useState('');
  const [expectedOutput, setExpectedOutput] = useState('');
  const [language, setLanguage] = useState('auto');
  const [baselineRunId, setBaselineRunId] = useState('');
  const [candidateRunId, setCandidateRunId] = useState('');
  const [comparison, setComparison] = useState(null);
  const [providerId, setProviderId] = useState('');
  const [modelName, setModelName] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(null);

  const loadDatasets = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [datasetResult, providerResult] = await Promise.all([apiRequest('/admin/ai-evaluation/datasets'), apiRequest('/admin/ai-providers?page=1&limit=100')]);
      if (!datasetResult?.success || !Array.isArray(datasetResult.data)) throw new Error(datasetResult?.message || 'Unable to load evaluation datasets.');
      if (!providerResult?.success || !Array.isArray(providerResult.data)) throw new Error(providerResult?.message || 'Unable to load AI providers.');
      setDatasets(datasetResult.data);
      setProviders(providerResult.data.filter((provider) => Number(provider.is_enabled) === 1));
    } catch (err) { setError(err.message || 'Unable to load evaluation center.'); }
    finally { setLoading(false); }
  }, []);

  const loadDataset = useCallback(async (id) => {
    if (!id) { setSelected(null); return; }
    try {
      const result = await apiRequest(`/admin/ai-evaluation/datasets/${id}`);
      if (!result?.success) throw new Error(result?.message || 'Unable to load dataset.');
      setSelected(result.data);
    } catch (err) { setNotice({ type: 'error', message: err.message }); }
  }, []);

  useEffect(() => { loadDatasets(); }, [loadDatasets]);
  useEffect(() => { loadDataset(selectedId); }, [selectedId, loadDataset]);

  function handleProviderChange(event) {
    const value = event.target.value;
    setProviderId(value);
    const provider = providers.find((item) => String(item.id) === value);
    setModelName(provider?.default_model || '');
  }

  async function createDataset(event) {
    event.preventDefault(); setSaving(true); setNotice(null);
    try {
      const result = await apiRequest('/admin/ai-evaluation/datasets', { method: 'POST', body: { name: datasetName, description: datasetDescription } });
      setDatasetName(''); setDatasetDescription('');
      setNotice({ type: 'success', message: 'Evaluation dataset created.' });
      await loadDatasets(); setSelectedId(String(result.data.id));
    } catch (err) { setNotice({ type: 'error', message: err.message }); }
    finally { setSaving(false); }
  }

  async function addCase(event) {
    event.preventDefault(); if (!selectedId) return;
    setSaving(true); setNotice(null);
    try {
      await apiRequest(`/admin/ai-evaluation/datasets/${selectedId}/cases`, { method: 'POST', body: { prompt, expectedOutput, language } });
      setPrompt(''); setExpectedOutput(''); setLanguage('auto');
      await loadDataset(selectedId); await loadDatasets();
      setNotice({ type: 'success', message: 'Test case added to dataset.' });
    } catch (err) { setNotice({ type: 'error', message: err.message }); }
    finally { setSaving(false); }
  }

  async function startBenchmark(event) {
    event.preventDefault(); setNotice(null);
    if (!selected || selected.cases.length === 0) { setNotice({ type: 'error', message: 'Add at least one test case before running a benchmark.' }); return; }
    if (!window.confirm(`This will send ${selected.cases.length} prompts from “${selected.name}” to the selected AI provider. Provider charges may apply. Continue?`)) return;
    setRunning(true);
    try {
      const result = await apiRequest('/admin/ai-evaluation/runs', { method: 'POST', body: { datasetId: Number(selectedId), providerId: Number(providerId), modelName, confirmRun: true } });
      setRunDetail(result.data);
      await loadDataset(selectedId); await loadDatasets();
      setNotice({ type: 'success', message: `Benchmark run #${result.data.id} finished with status ${result.data.status}.` });
    } catch (err) { setNotice({ type: 'error', message: err.message }); }
    finally { setRunning(false); }
  }

  async function compareRuns(event) {
    event.preventDefault();
    setComparison(null);
    try {
      const query = new URLSearchParams({ baselineRunId, candidateRunId }).toString();
      const result = await apiRequest(`/admin/ai-evaluation/compare?${query}`);
      setComparison(result.data);
    } catch (err) { setNotice({ type: 'error', message: err.message }); }
  }

  async function openRun(runId) {
    try {
      const result = await apiRequest(`/admin/ai-evaluation/runs/${runId}`);
      setRunDetail(result.data);
    } catch (err) { setNotice({ type: 'error', message: err.message }); }
  }

  return (
    <AdminPageContainer>
      <PageHeader title='AI Evaluation & Benchmark' description='Create repeatable test datasets and compare provider/model responses using a transparent lexical overlap score.' actions={<button type='button' onClick={loadDatasets} disabled={loading || running} className='rounded-xl border border-border bg-background px-4 py-2 text-sm text-foreground transition hover:bg-muted font-semibold text-foreground disabled:opacity-50'>Refresh</button>} />
      <Notice notice={notice} />
      {error && <div role='alert' className='rounded-lg border border-rose-500/25 bg-rose-500/10 p-4 text-sm text-rose-600 dark:text-rose-300'>{error}</div>}
      <section className='rounded-2xl border border-border bg-card/90 p-5 shadow-sm'>
        <h2 className='font-semibold text-foreground'>Create evaluation dataset</h2>
        <form onSubmit={createDataset} className='mt-4 grid gap-3 md:grid-cols-3'>
          <input aria-label='Dataset name' required minLength={2} maxLength={120} value={datasetName} onChange={(event) => setDatasetName(event.target.value)} placeholder='Dataset name' className='rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15' />
          <input aria-label='Description' maxLength={1000} value={datasetDescription} onChange={(event) => setDatasetDescription(event.target.value)} placeholder='Description (optional)' className='rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15' />
          <button type='submit' disabled={saving || !datasetName.trim()} className='rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50'>{saving ? 'Saving...' : 'Create dataset'}</button>
        </form>
      </section>
      <section className='grid gap-4 xl:grid-cols-[minmax(240px,0.8fr)_minmax(0,2fr)]'>
        <div className='rounded-2xl border border-border bg-card/90 p-5 shadow-sm'>
          <h2 className='font-semibold text-foreground'>Datasets</h2>
          {loading ? <p className='mt-4 text-sm text-muted-foreground'>Loading datasets...</p> : datasets.length === 0 ? <p className='mt-4 text-sm text-muted-foreground'>No datasets yet. Create one above.</p> : <div className='mt-3 space-y-2'>{datasets.map((dataset) => <button type='button' key={dataset.id} onClick={() => { setSelectedId(String(dataset.id)); setRunDetail(null); }} className={`w-full rounded-lg border p-3 text-left ${selectedId === String(dataset.id) ? 'border-primary/40 bg-primary/10' : 'border-border hover:bg-muted'}`}><span className='block text-sm font-semibold text-foreground'>{dataset.name}</span><span className='mt-1 block text-xs text-muted-foreground'>{dataset.caseCount} cases · {dataset.runCount} runs</span></button>)}</div>}
        </div>
        <div className='space-y-4'>
          {!selected ? <div className='rounded-xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground'>Select a dataset to manage test cases and run benchmarks.</div> : <>
            <div className='rounded-2xl border border-border bg-card/90 p-5 shadow-sm'>
              <h2 className='font-semibold text-foreground'>{selected.name}</h2><p className='mt-1 text-sm text-muted-foreground'>{selected.description || 'No description'} · {selected.cases.length} test cases</p>
              <form onSubmit={addCase} className='mt-4 space-y-3 border-t border-border/70 pt-4'>
                <h3 className='text-sm font-semibold text-foreground'>Add test case</h3>
                <textarea required maxLength={4000} rows={3} value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder='Test prompt sent to the model' className='w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15' />
                <textarea required maxLength={4000} rows={3} value={expectedOutput} onChange={(event) => setExpectedOutput(event.target.value)} placeholder='Expected/reference answer' className='w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15' />
                <select aria-label='Test language' value={language} onChange={(event) => setLanguage(event.target.value)} className='rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15'><option value='auto'>Auto / unspecified</option><option value='en'>English</option><option value='mr'>Marathi</option><option value='hi'>Hindi</option><option value='mixed'>Mixed language</option></select>
                <button type='submit' disabled={saving || selected.cases.length >= 30} className='rounded-xl border border-border bg-background px-4 py-2 text-sm text-foreground transition hover:bg-muted font-semibold text-foreground disabled:opacity-50'>Add test case ({selected.cases.length}/30)</button>
              </form>
            </div>
            <div className='rounded-2xl border border-border bg-card/90 p-5 shadow-sm'>
              <h2 className='font-semibold text-foreground'>Run benchmark</h2>
              <p className='mt-1 text-xs leading-5 text-amber-600 dark:text-amber-300'>Runs send the dataset prompts to the selected provider and may incur provider charges. Maximum 10 cases per run. The run is an explicit Master Admin action.</p>
              <form onSubmit={startBenchmark} className='mt-4 grid gap-3 md:grid-cols-3'>
                <select required value={providerId} onChange={handleProviderChange} className='rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15'><option value=''>Select enabled provider</option>{providers.map((provider) => <option key={provider.id} value={provider.id}>{provider.name}</option>)}</select>
                <input required maxLength={200} value={modelName} onChange={(event) => setModelName(event.target.value)} placeholder='Model name' className='rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15' />
                <button type='submit' disabled={running || saving || !providerId || !modelName.trim() || selected.cases.length === 0 || selected.cases.length > 10} className='rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50'>{running ? 'Running benchmark...' : 'Run benchmark'}</button>
              </form>
              {selected.cases.length > 10 && <p className='mt-2 text-xs text-amber-600 dark:text-amber-300'>Split this dataset into smaller datasets to run a maximum of 10 cases at a time.</p>}
            </div>
            <div className='rounded-2xl border border-border bg-card/90 p-5 shadow-sm'>
              <h2 className='font-semibold text-foreground'>Test cases</h2>
              {selected.cases.length === 0 ? <p className='mt-3 text-sm text-muted-foreground'>No cases added.</p> : <div className='mt-3 space-y-3'>{selected.cases.map((item, index) => <article key={item.id} className='rounded-lg border border-border/70 p-3'><p className='text-xs font-semibold uppercase text-muted-foreground'>Case {index + 1}</p><p className='mt-1 text-xs text-muted-foreground'>Language: {item.language || 'auto'}</p><p className='mt-2 whitespace-pre-wrap text-sm text-foreground'>{item.prompt}</p><p className='mt-2 whitespace-pre-wrap text-xs text-muted-foreground'>Expected: {item.expectedOutput}</p></article>)}</div>}
            </div>
            <div className='rounded-2xl border border-border bg-card/90 p-5 shadow-sm'>
              <h2 className='font-semibold text-foreground'>Run history</h2>
              {selected.runs.length === 0 ? <p className='mt-3 text-sm text-muted-foreground'>No benchmark runs yet.</p> : <div className='mt-3 overflow-x-auto'><table className='min-w-full text-left text-sm'><thead className='border-b bg-muted text-xs uppercase text-muted-foreground'><tr><th className='p-3'>Run</th><th className='p-3'>Provider / model</th><th className='p-3'>Status</th><th className='p-3'>Score</th><th className='p-3'>Latency</th><th className='p-3'>Details</th></tr></thead><tbody>{selected.runs.map((run) => <tr key={run.id} className='border-b border-border/70'><td className='p-3'>#{run.id}</td><td className='p-3'>{run.providerName} / {run.modelName}</td><td className='p-3'>{run.status}</td><td className='p-3'>{run.averageScore}%</td><td className='p-3'>{run.averageLatencyMs} ms</td><td className='p-3'><button type='button' onClick={() => openRun(run.id)} className='font-semibold text-primary hover:underline'>View</button></td></tr>)}</tbody></table></div>}
              <form onSubmit={compareRuns} className='mt-4 grid gap-3 border-t border-border/70 pt-4 md:grid-cols-3'>
                <select required value={baselineRunId} onChange={(event) => setBaselineRunId(event.target.value)} className='rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15'><option value=''>Baseline run</option>{selected.runs.map((run) => <option key={run.id} value={run.id}>Run #{run.id} · {run.modelName}</option>)}</select>
                <select required value={candidateRunId} onChange={(event) => setCandidateRunId(event.target.value)} className='rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15'><option value=''>Candidate run</option>{selected.runs.map((run) => <option key={run.id} value={run.id}>Run #{run.id} · {run.modelName}</option>)}</select>
                <button type='submit' disabled={!baselineRunId || !candidateRunId || selected.runs.length < 2} className='rounded-xl border border-primary/30 bg-primary/5 px-4 py-2 text-sm font-semibold text-primary transition hover:bg-primary/10 disabled:opacity-50'>Compare runs</button>
              </form>
              {comparison && <div className='mt-4 grid gap-3 rounded-lg bg-muted p-4 md:grid-cols-2'><div><p className='text-xs font-semibold uppercase text-muted-foreground'>Baseline · #{comparison.baseline.id}</p><p className='mt-1 text-sm font-semibold'>{comparison.baseline.providerName} / {comparison.baseline.modelName}</p><p className='mt-1 text-sm'>Score {comparison.baseline.averageScore}% · {comparison.baseline.averageLatencyMs} ms</p></div><div><p className='text-xs font-semibold uppercase text-muted-foreground'>Candidate · #{comparison.candidate.id}</p><p className='mt-1 text-sm font-semibold'>{comparison.candidate.providerName} / {comparison.candidate.modelName}</p><p className='mt-1 text-sm'>Score {comparison.candidate.averageScore}% · {comparison.candidate.averageLatencyMs} ms</p></div><p className='text-sm font-semibold md:col-span-2'>Score delta: {comparison.scoreDelta > 0 ? '+' : ''}{comparison.scoreDelta}% · Latency delta: {comparison.latencyDeltaMs > 0 ? '+' : ''}{comparison.latencyDeltaMs} ms</p><p className='text-xs text-muted-foreground md:col-span-2'>{comparison.interpretation}</p></div>}
            </div>
          </>}</div>
      </section>
      {runDetail && <section className='rounded-2xl border border-border bg-card/90 p-5 shadow-sm'><div className='flex flex-wrap items-center justify-between gap-2'><div><h2 className='font-semibold text-foreground'>Benchmark run #{runDetail.id}</h2><p className='mt-1 text-xs text-muted-foreground'>{runDetail.providerName} · {runDetail.modelName} · {runDetail.status}</p></div><button type='button' onClick={() => setRunDetail(null)} className='rounded-lg border border-border px-3 py-1.5 text-sm'>Close</button></div><div className='mt-4 grid grid-cols-2 gap-3 md:grid-cols-4'><div className='rounded-lg bg-muted p-3'><p className='text-xs text-muted-foreground'>Average lexical score</p><p className='mt-1 text-xl font-bold'>{runDetail.averageScore}%</p></div><div className='rounded-lg bg-muted p-3'><p className='text-xs text-muted-foreground'>Successful cases</p><p className='mt-1 text-xl font-bold'>{runDetail.successfulCases}</p></div><div className='rounded-lg bg-muted p-3'><p className='text-xs text-muted-foreground'>Failed cases</p><p className='mt-1 text-xl font-bold'>{runDetail.failedCases}</p></div><div className='rounded-lg bg-muted p-3'><p className='text-xs text-muted-foreground'>Average latency</p><p className='mt-1 text-xl font-bold'>{runDetail.averageLatencyMs} ms</p></div></div><p className='mt-3 text-xs text-muted-foreground'>Lexical overlap is a deterministic text similarity metric, not a semantic correctness or safety score.</p><div className='mt-4 space-y-3'>{runDetail.results.map((result) => <article key={result.id} className='rounded-lg border border-border p-4'><div className='flex flex-wrap justify-between gap-2'><span className='text-sm font-semibold'>Case #{result.caseId} · {result.status}</span><span className='text-sm tabular-nums'>{result.score}% · {result.latencyMs} ms</span></div><p className='mt-3 text-xs font-semibold uppercase text-muted-foreground'>Prompt</p><p className='mt-1 whitespace-pre-wrap text-sm'>{result.prompt}</p><p className='mt-3 text-xs font-semibold uppercase text-muted-foreground'>Expected</p><p className='mt-1 whitespace-pre-wrap text-sm'>{result.expectedOutput}</p>{result.actualOutput && <><p className='mt-3 text-xs font-semibold uppercase text-muted-foreground'>Actual</p><p className='mt-1 whitespace-pre-wrap text-sm'>{result.actualOutput}</p></>}{result.errorMessage && <p className='mt-3 text-sm text-rose-600 dark:text-rose-300'>{result.errorMessage}</p>}</article>)}</div></section>}
    </AdminPageContainer>
  );
}