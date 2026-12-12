import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode,
  FileJson,
  FileText,
  FolderOpen,
  GitBranch,
  Play,
  Printer,
  RefreshCw,
  UploadCloud,
} from 'lucide-react';
import { FamilyProjectData } from '../types/genealogy';
import {
  DEPLOY_YML_PREVIEW,
  fetchRepoSummary,
  fetchWorkflowRuns,
  GitHubRepoSummary,
  GitHubWorkflowRun,
  pullTreeFromGithub,
  pushTreeToGithub,
  triggerDeployWorkflow,
} from '../utils/githubApi';

interface GithubAndExportCenterProps {
  project: FamilyProjectData;
  onReplaceProject: (next: FamilyProjectData) => void;
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
  onExportWord: () => void;
  onExportGedcom: () => void;
  onPrintChronicle: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

const SCRIPT_TABS = [
  {
    id: 'deploy',
    label: '.github/workflows/deploy.yml',
    content: DEPLOY_YML_PREVIEW,
  },
  {
    id: 'validate',
    label: 'scripts/validate-tree.mjs',
    content: `// Automatyczna walidacja drzewa JSON w GitHub Actions
npm run tree:validate
// Sprawdza: unikalne ID osób, poprawność dat urodzin i zgonów,
// spójność powiązań rodzic-dziecko oraz małżeństw w data/family-tree.json.`,
  },
  {
    id: 'gedcom',
    label: 'scripts/export-gedcom.mjs',
    content: `// Konwersja JSON -> standard genealogiczny GEDCOM 5.5.1
npm run tree:gedcom
// Generuje plik exports/rodzina.ged gotowy do zaimportowania
// w dowolnym programie genealogicznym oraz archiwizowany w artefaktach Actions.`,
  },
  {
    id: 'sync',
    label: 'scripts/sync-github.mjs',
    content: `// Jedno polecenie do pełnej synchronizacji i wyzwolenia deploy.yml
npm run github:sync
// 1. Waliduje data/family-tree.json
// 2. Generuje exports/rodzina.ged
// 3. Sprawdza TypeScript (npm run lint) i buduje Vite
// 4. Tworzy commit i wykonuje git push -> startuje deploy.yml`,
  },
];

export const GithubAndExportCenter: React.FC<GithubAndExportCenterProps> = ({
  project,
  onReplaceProject,
  onExportJson,
  onImportJsonFile,
  onExportWord,
  onExportGedcom,
  onPrintChronicle,
  onNotify,
}) => {
  const [owner, setOwner] = useState('twoj-login-github');
  const [repo, setRepo] = useState('myheritage-pl-rodzina');
  const [branch, setBranch] = useState('main');
  const [filePath, setFilePath] = useState('data/family-tree.json');
  const [token, setToken] = useState('');
  const [commitMessage, setCommitMessage] = useState(
    'chore(genealogia): synchronizacja drzewa z aplikacji'
  );

  const [repoInfo, setRepoInfo] = useState<GitHubRepoSummary | null>(null);
  const [runs, setRuns] = useState<GitHubWorkflowRun[]>([]);
  const [loadingGithub, setLoadingGithub] = useState(false);
  const [activeScriptTab, setActiveScriptTab] = useState(SCRIPT_TABS[0].id);
  const [copiedTab, setCopiedTab] = useState(false);

  const activeTabObj = SCRIPT_TABS.find((t) => t.id === activeScriptTab) || SCRIPT_TABS[0];

  const handleCheckRepo = async () => {
    setLoadingGithub(true);
    try {
      const [summary, workflowRuns] = await Promise.all([
        fetchRepoSummary(owner, repo, token),
        fetchWorkflowRuns(owner, repo, token).catch(() => []),
      ]);
      setRepoInfo(summary);
      setRuns(workflowRuns);
      onNotify(`Połączono z repozytorium ${summary.full_name}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Błąd połączenia z GitHub.', true);
    } finally {
      setLoadingGithub(false);
    }
  };

  const handlePullFromGithub = async () => {
    setLoadingGithub(true);
    try {
      const pulled = await pullTreeFromGithub(owner, repo, branch, filePath, token);
      onReplaceProject(pulled);
      onNotify(`Pobrano drzewo „${pulled.treeName}” z GitHub (${pulled.people.length} osób).`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Nie udało się pobrać pliku z GitHub.', true);
    } finally {
      setLoadingGithub(false);
    }
  };

  const handlePushToGithub = async () => {
    setLoadingGithub(true);
    try {
      const res = await pushTreeToGithub({
        owner,
        repo,
        branch,
        filePath,
        token,
        project,
        message: commitMessage,
      });
      onNotify(
        `Zsynchronizowano z GitHub (commit ${res.sha.slice(0, 7)}). Workflow deploy.yml został uruchomiony.`
      );
      const updatedRuns = await fetchWorkflowRuns(owner, repo, token).catch(() => []);
      setRuns(updatedRuns);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Nie udało się zapisać na GitHub.', true);
    } finally {
      setLoadingGithub(false);
    }
  };

  const handleTriggerDeploy = async () => {
    setLoadingGithub(true);
    try {
      await triggerDeployWorkflow(owner, repo, branch, token);
      onNotify('Wysłano sygnał workflow_dispatch do .github/workflows/deploy.yml.');
      const updatedRuns = await fetchWorkflowRuns(owner, repo, token).catch(() => []);
      setRuns(updatedRuns);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Błąd uruchamiania workflow.', true);
    } finally {
      setLoadingGithub(false);
    }
  };

  const handleCopySnippet = async () => {
    await navigator.clipboard.writeText(activeTabObj.content);
    setCopiedTab(true);
    setTimeout(() => setCopiedTab(false), 1800);
  };

  const handleDownloadDeployYml = () => {
    const blob = new Blob([DEPLOY_YML_PREVIEW + '\n'], { type: 'text/yaml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'deploy.yml';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Section 1: Documents Export & Print */}
      <div className="rounded-2xl border border-[#E5DFD6] bg-white p-6 sm:p-8">
        <p className="text-xs font-medium text-[#E9642A]">Eksport, Archiwizacja i Wydruk</p>
        <h2 className="mt-1 font-display text-3xl font-semibold text-[#241D23]">
          Zapisz JSON, otwórz JSON, eksportuj do MS Word i drukuj
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-[#5C535A]">
          Wszystkie operacje działają lokalnie w Twojej przeglądarce dla aktualnego drzewa{' '}
          <strong className="text-[#241D23]">{project.treeName}</strong> ({project.people.length}{' '}
          osób).
        </p>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <button
            onClick={onExportJson}
            className="flex flex-col items-start justify-between rounded-xl border border-[#E5DFD6] bg-[#FAF8F5] p-4 text-left transition-colors hover:border-[#E9642A]"
          >
            <FileJson className="h-5 w-5 text-[#E9642A]" />
            <div className="mt-3">
              <p className="text-sm font-semibold text-[#241D23]">Zapisz plik JSON</p>
              <p className="mt-0.5 text-xs text-[#5C535A]">Pełny zapis drzewa i DNA</p>
            </div>
          </button>

          <label className="flex cursor-pointer flex-col items-start justify-between rounded-xl border border-[#E5DFD6] bg-[#FAF8F5] p-4 text-left transition-colors hover:border-[#3F7A4A]">
            <FolderOpen className="h-5 w-5 text-[#3F7A4A]" />
            <div className="mt-3">
              <p className="text-sm font-semibold text-[#241D23]">Otwórz plik JSON</p>
              <p className="mt-0.5 text-xs text-[#5C535A]">Wczytaj drzewo z dysku</p>
            </div>
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportJsonFile(file);
                e.currentTarget.value = '';
              }}
            />
          </label>

          <button
            onClick={onExportWord}
            className="flex flex-col items-start justify-between rounded-xl border border-[#E5DFD6] bg-[#FAF8F5] p-4 text-left transition-colors hover:border-[#2E6F95]"
          >
            <FileText className="h-5 w-5 text-[#2E6F95]" />
            <div className="mt-3">
              <p className="text-sm font-semibold text-[#241D23]">Zapisz do MS Word</p>
              <p className="mt-0.5 text-xs text-[#5C535A]">Kronika Rodzinna (.docx)</p>
            </div>
          </button>

          <button
            onClick={onPrintChronicle}
            className="flex flex-col items-start justify-between rounded-xl border border-[#E5DFD6] bg-[#FAF8F5] p-4 text-left transition-colors hover:border-[#241D23]"
          >
            <Printer className="h-5 w-5 text-[#241D23]" />
            <div className="mt-3">
              <p className="text-sm font-semibold text-[#241D23]">Drukuj (A4)</p>
              <p className="mt-0.5 text-xs text-[#5C535A]">Wykres i biogramy do druku</p>
            </div>
          </button>

          <button
            onClick={onExportGedcom}
            className="flex flex-col items-start justify-between rounded-xl border border-[#E5DFD6] bg-[#FAF8F5] p-4 text-left transition-colors hover:border-[#7B5EA7]"
          >
            <Download className="h-5 w-5 text-[#7B5EA7]" />
            <div className="mt-3">
              <p className="text-sm font-semibold text-[#241D23]">Eksport GEDCOM</p>
              <p className="mt-0.5 text-xs text-[#5C535A]">Standard 5.5.1 (.ged)</p>
            </div>
          </button>
        </div>
      </div>

      {/* Section 2: GitHub Live Repository Sync + Actions */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E5DFD6] bg-white p-6 sm:p-8 lg:col-span-6">
          <div className="flex items-center gap-2">
            <GitBranch className="h-5 w-5 text-[#E9642A]" />
            <h3 className="font-display text-2xl font-semibold text-[#241D23]">
              Synchronizacja z repozytorium GitHub
            </h3>
          </div>
          <p className="mt-2 text-sm text-[#5C535A]">
            Połącz dowolne repozytorium GitHub przez REST API, aby pobierać i wysyłać plik{' '}
            <code className="font-mono-tabular text-[#241D23]">data/family-tree.json</code> oraz
            wyzwalać automatyczną kompilację <code className="font-mono-tabular text-[#241D23]">deploy.yml</code>.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#5C535A]">
                Właściciel / Organizacja
              </label>
              <input
                type="text"
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                className="w-full rounded-lg border border-[#DCD4C8] bg-[#FAF8F5] px-3 py-2 text-sm focus:border-[#E9642A] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#5C535A]">
                Nazwa repozytorium
              </label>
              <input
                type="text"
                value={repo}
                onChange={(e) => setRepo(e.target.value)}
                className="w-full rounded-lg border border-[#DCD4C8] bg-[#FAF8F5] px-3 py-2 text-sm focus:border-[#E9642A] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#5C535A]">Gałąź</label>
              <input
                type="text"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="w-full rounded-lg border border-[#DCD4C8] bg-[#FAF8F5] px-3 py-2 text-sm focus:border-[#E9642A] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#5C535A]">
                Ścieżka danych JSON
              </label>
              <input
                type="text"
                value={filePath}
                onChange={(e) => setFilePath(e.target.value)}
                className="w-full rounded-lg border border-[#DCD4C8] bg-[#FAF8F5] px-3 py-2 text-sm font-mono-tabular focus:border-[#E9642A] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-3">
            <label className="mb-1 block text-xs font-medium text-[#5C535A]">
              GitHub Personal Access Token (tylko w pamięci przeglądarki — potrzebny do zapisu)
            </label>
            <input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="ghp_... (opcjonalnie dla publicznego odczytu)"
              className="w-full rounded-lg border border-[#DCD4C8] bg-[#FAF8F5] px-3 py-2 text-sm font-mono-tabular focus:border-[#E9642A] focus:outline-none"
            />
          </div>

          <div className="mt-3">
            <label className="mb-1 block text-xs font-medium text-[#5C535A]">
              Wiadomość commita przy synchronizacji
            </label>
            <input
              type="text"
              value={commitMessage}
              onChange={(e) => setCommitMessage(e.target.value)}
              className="w-full rounded-lg border border-[#DCD4C8] bg-[#FAF8F5] px-3 py-2 text-sm focus:border-[#E9642A] focus:outline-none"
            />
          </div>

          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              disabled={loadingGithub}
              onClick={handleCheckRepo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD4C8] bg-white px-3.5 py-2 text-xs font-medium text-[#241D23] hover:bg-[#FAF8F5] disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Sprawdź status</span>
            </button>
            <button
              disabled={loadingGithub}
              onClick={handlePullFromGithub}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD4C8] bg-white px-3.5 py-2 text-xs font-medium text-[#241D23] hover:bg-[#FAF8F5] disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Pobierz JSON</span>
            </button>
            <button
              disabled={loadingGithub}
              onClick={handlePushToGithub}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E9642A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D3541D] disabled:opacity-50 whitespace-nowrap"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              <span>Wyślij i uruchom deploy.yml</span>
            </button>
            <button
              disabled={loadingGithub}
              onClick={handleTriggerDeploy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#241D23] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#3A3038] disabled:opacity-50 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Uruchom workflow_dispatch</span>
            </button>
          </div>

          {/* Live Repo Info & Workflow Runs */}
          {repoInfo && (
            <div className="mt-5 rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] p-4 text-xs">
              <p className="font-semibold text-[#241D23]">
                Repozytorium: {repoInfo.full_name} · Gałąź domyślna: {repoInfo.default_branch}
              </p>
              {runs.length > 0 && (
                <div className="mt-3 space-y-1.5">
                  <p className="font-medium text-[#5C535A]">Ostatnie uruchomienia GitHub Actions:</p>
                  {runs.slice(0, 4).map((run) => (
                    <a
                      key={run.id}
                      href={run.html_url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between rounded-md bg-white px-2.5 py-1.5 hover:text-[#E9642A]"
                    >
                      <span className="truncate font-medium">{run.name}</span>
                      <span className="font-mono-tabular text-[11px] text-[#5C535A]">
                        {run.conclusion || run.status} · {run.head_branch}
                      </span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Workflow deploy.yml & Scripts Inspector */}
        <div className="rounded-2xl border border-[#E5DFD6] bg-white p-6 sm:p-8 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FileCode className="h-5 w-5 text-[#2E6F95]" />
              <h3 className="font-display text-2xl font-semibold text-[#241D23]">
                Workflow deploy.yml i skrypty repozytorium
              </h3>
            </div>
            <button
              onClick={handleDownloadDeployYml}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD4C8] px-3 py-1.5 text-xs font-medium text-[#241D23] hover:bg-[#FAF8F5] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Pobierz deploy.yml</span>
            </button>
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {SCRIPT_TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveScriptTab(tab.id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  activeScriptTab === tab.id
                    ? 'bg-[#241D23] text-white'
                    : 'bg-[#F3EFE9] text-[#5C535A] hover:text-[#241D23]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative mt-4 overflow-hidden rounded-xl border border-[#2A2229] bg-[#1E181D]">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-xs text-[#D8D0D4]">
              <span className="font-mono-tabular">{activeTabObj.label}</span>
              <button
                onClick={handleCopySnippet}
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-white hover:bg-white/10"
              >
                {copiedTab ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#7AE582]" />
                    <span>Skopiowano</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Kopiuj</span>
                  </>
                )}
              </button>
            </div>
            <pre className="max-h-[380px] overflow-auto p-4 font-mono-tabular text-xs leading-relaxed text-[#F5EFE9]">
              <code>{activeTabObj.content}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
