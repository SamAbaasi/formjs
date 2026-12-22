// Low-token reporter: prints ONE line per failing test (project, title, first error line)
// and a one-line total. Everything else goes to test-results/summary.json.
import type { Reporter, TestCase, TestResult, FullResult } from '@playwright/test/reporter';
import { mkdirSync, writeFileSync } from 'node:fs';

const strip = (s: string) => s.replace(/\u001b\[[0-9;]*m/g, '');

export default class CompactReporter implements Reporter {
  private rows: { project: string; title: string; status: string; error?: string; ms: number }[] = [];

  onTestEnd(test: TestCase, result: TestResult) {
    const project = test.parent.project()?.name || '';
    const title = test.titlePath().slice(2).join(' › ');
    const err = result.errors[0];
    const first = err ? strip(err.message || String(err.value || '')).split('\n').find((l) => l.trim()) || 'error' : undefined;
    this.rows.push({ project, title, status: result.status, error: first?.slice(0, 220), ms: result.duration });
    if (result.status !== 'passed' && result.status !== 'skipped' && test.expectedStatus !== result.status) {
      console.log(`✗ [${project}] ${title} — ${first?.slice(0, 220)}`);
    }
  }

  onEnd(result: FullResult) {
    const count = (s: string) => this.rows.filter((r) => r.status === s).length;
    mkdirSync('test-results', { recursive: true });
    const out = process.env.E2E_OUT || 'test-results';
    mkdirSync(out, { recursive: true });
    writeFileSync(`${out}/summary.json`, JSON.stringify({ status: result.status, rows: this.rows }, null, 1));
    console.log(`e2e: ${result.status} — passed ${count('passed')}, failed ${count('failed') + count('timedOut')}, skipped ${count('skipped')} (details: ${out}/summary.json)`);
  }

  printsToStdio() { return true; }
}
