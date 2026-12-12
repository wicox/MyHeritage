import { FamilyProjectData } from '../types/genealogy';

export interface GitHubWorkflowRun {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  html_url: string;
  created_at: string;
  head_branch: string;
  event: string;
}

export interface GitHubRepoSummary {
  full_name: string;
  default_branch: string;
  html_url: string;
  private: boolean;
  updated_at: string;
}

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToUtf8(base64: string): string {
  const clean = base64.replace(/\s/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function buildHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token?.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }
  return headers;
}

export async function fetchRepoSummary(
  owner: string,
  repo: string,
  token?: string
): Promise<GitHubRepoSummary> {
  const res = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
    headers: buildHeaders(token),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Błąd GitHub API (${res.status})`);
  }
  return res.json();
}

export async function fetchWorkflowRuns(
  owner: string,
  repo: string,
  token?: string
): Promise<GitHubWorkflowRun[]> {
  const res = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/actions/runs?per_page=8`,
    { headers: buildHeaders(token) }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Nie udało się pobrać historii uruchomień (${res.status})`);
  }
  const data = await res.json();
  return data.workflow_runs || [];
}

export async function pullTreeFromGithub(
  owner: string,
  repo: string,
  branch: string,
  filePath: string,
  token?: string
): Promise<FamilyProjectData> {
  const res = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/contents/${filePath}?ref=${encodeURIComponent(branch)}`,
    { headers: buildHeaders(token) }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Nie znaleziono pliku ${filePath} w repozytorium (${res.status})`);
  }
  const data = await res.json();
  const decoded = base64ToUtf8(data.content);
  return JSON.parse(decoded) as FamilyProjectData;
}

export async function pushTreeToGithub(params: {
  owner: string;
  repo: string;
  branch: string;
  filePath: string;
  token: string;
  project: FamilyProjectData;
  message: string;
}): Promise<{ commitUrl: string; sha: string }> {
  const { owner, repo, branch, filePath, token, project, message } = params;
  if (!token.trim()) {
    throw new Error('Podaj osobisty token GitHub (PAT z uprawnieniem repo/contents), aby wysłać zmiany.');
  }

  let existingSha: string | undefined;
  const checkRes = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/contents/${filePath}?ref=${encodeURIComponent(branch)}`,
    { headers: buildHeaders(token) }
  );
  if (checkRes.ok) {
    const existing = await checkRes.json();
    existingSha = existing.sha;
  }

  const content = utf8ToBase64(
    JSON.stringify({ ...project, updatedAt: new Date().toISOString() }, null, 2) + '\n'
  );

  const putRes = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/contents/${filePath}`,
    {
      method: 'PUT',
      headers: {
        ...buildHeaders(token),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: message || 'chore(genealogia): aktualizacja drzewa z aplikacji MyHeritage PL',
        content,
        branch,
        ...(existingSha ? { sha: existingSha } : {}),
      }),
    }
  );

  if (!putRes.ok) {
    const err = await putRes.json().catch(() => ({}));
    throw new Error(err.message || `Błąd zapisu na GitHub (${putRes.status})`);
  }

  const result = await putRes.json();
  return {
    commitUrl: result.commit?.html_url || '',
    sha: result.commit?.sha || '',
  };
}

export async function triggerDeployWorkflow(
  owner: string,
  repo: string,
  branch: string,
  token: string
): Promise<void> {
  if (!token.trim()) {
    throw new Error('Token GitHub z uprawnieniem actions:write jest wymagany do wywołania workflow.');
  }
  const res = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/actions/workflows/deploy.yml/dispatches`,
    {
      method: 'POST',
      headers: {
        ...buildHeaders(token),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ref: branch,
        inputs: { deploy_target: 'github-pages' },
      }),
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Nie udało się uruchomić deploy.yml (${res.status})`);
  }
}

export const DEPLOY_YML_PREVIEW = `name: Automatyczna Kompilacja i Wdrożenie (Deploy)

on:
  push:
    branches: [main, master]
  workflow_dispatch:
    inputs:
      deploy_target:
        default: 'github-pages'
        type: choice
        options: [github-pages, artifact-only]

permissions:
  contents: read
  pages: write
  id-token: write

jobs:
  validate-and-compile:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
      - run: |
          if [ -f package-lock.json ]; then
            npm ci
          else
            npm install --no-audit --no-fund --legacy-peer-deps
          fi
      - run: npm run lint
      - run: npm run tree:validate
      - run: npm run tree:gedcom
      - run: npm run tree:report
      - run: VITE_BASE_PATH=./ npm run build
      - uses: actions/upload-pages-artifact@v3
        with:
          path: ./dist

  deploy-pages:
    needs: validate-and-compile
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4`;
