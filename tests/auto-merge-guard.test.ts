// Own-pull-requests-only auto-merge (Ruling, Krish, 2026-11-14, decision 1.11).
// Runs the real jq rule .github/workflows/auto-merge.yml runs: only a ready
// pull request of ours, at the commit whose checks passed, merges itself.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const RULE = '.github/scripts/auto-merge-pick.jq'
const SHA = 'a'.repeat(40)
const OWNER = 'krishanraja'
const ours = {
  number: 7, headRefOid: SHA, isDraft: false, isCrossRepository: false,
  author: { login: 'krishanraja' }, headRepositoryOwner: { login: OWNER },
}
const pick = (prs: unknown[]): string =>
  execFileSync('jq', ['-r', '--arg', 'sha', SHA, '--arg', 'owner', OWNER, '-f', RULE], { input: JSON.stringify(prs) }).toString().trim()

test('merges our own ready pull request at the green commit', () => {
  assert.equal(pick([ours]), '7')
})
test('merges a pull request the Actions bot opened', () => {
  assert.equal(pick([{ ...ours, author: { login: 'app/github-actions', is_bot: true } }]), '7')
})
test('never merges a fork', () => {
  assert.equal(pick([{ ...ours, isCrossRepository: true }]), '')
  assert.equal(pick([{ ...ours, headRepositoryOwner: { login: 'stranger' } }]), '')
})
test('never merges a stranger, even on our own branch', () => {
  assert.equal(pick([{ ...ours, author: { login: 'stranger' } }]), '')
  assert.equal(pick([{ ...ours, author: null }]), '')
})
test('leaves drafts and other commits alone', () => {
  assert.equal(pick([{ ...ours, isDraft: true }]), '')
  assert.equal(pick([{ ...ours, headRefOid: 'b'.repeat(40) }]), '')
  assert.equal(pick([]), '')
})
test('the workflow waits on this repository\'s own checks and refuses a run from elsewhere', () => {
  const wf = readFileSync('.github/workflows/auto-merge.yml', 'utf8')
  assert.match(wf, /workflows: \["CI", "Repository operating context"\]/)
  assert.match(wf, /REQUIRED: '\["CI", "Repository operating context"\]'\n/)
  assert.match(wf, /workflow_run\.head_repository\.full_name == github\.repository/)
  assert.match(wf, /workflow_run\.event == 'pull_request'/)
  assert.match(wf, /-f \.github\/scripts\/auto-merge-pick\.jq/)
  assert.match(wf, /isCrossRepository,author,headRepositoryOwner,labels/)
})
// A merge made with the Actions token starts no push workflow, so the generated
// fold in harness-repository-context.yml never ran after one and closeout notes
// waited on main (found 2026-11-14). The merge now starts closeout-fold.yml,
// whose fold is the generated job's, word for word.
test('a merge starts the closeout fold, and that fold is the generated one', () => {
  const wf = readFileSync('.github/workflows/auto-merge.yml', 'utf8')
  assert.match(wf, /\n  actions: write\n/)
  assert.match(wf, /gh pr merge "\$pr"[^\n]*\n[^\n]*\n\s*#[^\n]*\n\s*gh workflow run closeout-fold\.yml -R "\$REPO" --ref main/)
  const fold = readFileSync('.github/workflows/closeout-fold.yml', 'utf8')
  assert.match(fold, /\non:\n  workflow_dispatch:\n/)
  assert.match(fold, /concurrency:\n  group: closeout-fold\n  cancel-in-progress: false\n/)
  const steps = (text: string) => text.slice(text.lastIndexOf('      - name: Fold closeout notes into NOW.md')).trimEnd()
  const generated = readFileSync('.github/workflows/harness-repository-context.yml', 'utf8')
  assert.ok(steps(generated).includes('harness-closeout.mjs --fold'), 'the generated fold step is where it was')
  // Word for word but the hook's hash, which the fold reads from the generated
  // job on main, so a harness update to both never leaves this copy behind
  // (a copied hash held harness pull request #63 red from 2026-12-12).
  const copied = /echo "[0-9a-f]{64}  \.claude\/hooks\/harness-closeout\.mjs" \| sha256sum/
  const read = "grep -m1 -oE '[0-9a-f]{64}  \\.claude/hooks/harness-closeout\\.mjs' .github/workflows/harness-repository-context.yml | sha256sum"
  assert.match(steps(generated), copied, 'the generated fold still checks the hook against a hash')
  assert.ok(steps(fold).includes(read), 'the fold reads the hash from the generated job')
  assert.doesNotMatch(steps(fold), copied, 'the fold keeps no copied hash')
  assert.equal(steps(fold), steps(generated).replace(copied, read))
})
// The hash the fold reads is the generated job's, and it matches the hook on
// this commit, so the fold's check passes where the generated one does.
test('the fold\'s hash read finds exactly the generated job\'s hash, and it is the hook\'s', () => {
  const generated = readFileSync('.github/workflows/harness-repository-context.yml', 'utf8')
  const line = execFileSync('grep', ['-m1', '-oE', '[0-9a-f]{64}  \\.claude/hooks/harness-closeout\\.mjs', '.github/workflows/harness-repository-context.yml']).toString()
  assert.match(line, /^[0-9a-f]{64}  \.claude\/hooks\/harness-closeout\.mjs\n$/)
  assert.ok(generated.includes(`echo "${line.trim()}" | sha256sum`))
  execFileSync('sha256sum', ['--check', '--status'], { input: line })
})

// No check on the head commit may be failed or still running, whatever its name (AGENTS.md, "Authority"; Rulings,
// Krish, 2026-11-18, 2026-11-24 and 2026-12-07). #97 merged on 22 December 2026 while its closeout
// check was red, because only the run named CI was counted.
// These run the workflow's own merge step, its real shell and jq, against a stand-in `gh` that records what it is asked.
const WORKFLOW = readFileSync('.github/workflows/auto-merge.yml', 'utf8')
const REQUIRED: string[] = JSON.parse(/\n {10}REQUIRED: '(\[[^\n]*\])'\n/.exec(WORKFLOW)![1])
type Run = { name: string; event: string; status: string; conclusion: string | null }
const run = (name: string, conclusion: string | null = 'success', event = 'pull_request', status = 'completed'): Run => ({ name, event, status, conclusion })
const green = (): Run[] => REQUIRED.map(name => run(name))
function mergeStep(runs: Run[], { total = runs.length, labels = [] }: { total?: number; labels?: { name: string }[] } = {}): { merged: boolean; said: string } {
  const dir = mkdtempSync(join(tmpdir(), 'auto-merge-'))
  try {
    const script = /\n {8}run: \|\n((?: {10}[^\n]*\n|\n)+)/.exec(WORKFLOW)![1].replace(/^ {10}/gm, '')
    writeFileSync(join(dir, 'step.sh'), script)
    writeFileSync(join(dir, 'prs.json'), JSON.stringify([{ ...ours, labels }]))
    writeFileSync(join(dir, 'runs.json'), JSON.stringify({ total_count: total, workflow_runs: runs }))
    writeFileSync(join(dir, 'gh'), `#!/bin/sh
echo "$*" >> "${dir}/calls"
case "$1 $2" in
  "pr list") cat "${dir}/prs.json" ;;
  "pr view") echo 0 ;;
  "api "*) q=.; while [ $# -gt 0 ]; do [ "$1" = --jq ] && q=$2; shift; done; jq -r "$q" "${dir}/runs.json" ;;
esac
`, { mode: 0o755 })
    const said = execFileSync('bash', ['-e', join(dir, 'step.sh')], {
      env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, GH_TOKEN: 'none', REPO: `${OWNER}/repo`, SHA, BRANCH: 'claude/x', OWNER, REQUIRED: JSON.stringify(REQUIRED) },
    }).toString()
    return { merged: readFileSync(join(dir, 'calls'), 'utf8').includes('pr merge 7 '), said }
  } finally { rmSync(dir, { recursive: true, force: true }) }
}

test('merges when every check on the head commit is finished and green', () => {
  assert.equal(mergeStep(green()).merged, true)
  assert.equal(mergeStep([...green(), run('Another check'), run('A skipped one', 'skipped'), run(REQUIRED[0], 'success', 'push')]).merged, true)
})
test('never merges while any other check on the head commit has failed', () => {
  for (const conclusion of ['failure', 'cancelled', 'timed_out', 'action_required', 'startup_failure', 'stale']) {
    const { merged, said } = mergeStep([...green(), run('Another check', conclusion)])
    assert.equal(merged, false, conclusion)
    assert.ok(said.includes(`Another check (pull_request): ${conclusion}`), said)
  }
})
test('waits while any other check on the head commit is queued or running', () => {
  for (const status of ['queued', 'in_progress', 'waiting', 'pending', 'requested'])
    assert.equal(mergeStep([...green(), run('Another check', null, 'pull_request', status)]).merged, false, status)
})
test('every required check must have run on the pull request itself, and every copy of it must be green', () => {
  assert.equal(mergeStep([]).merged, false)
  for (const name of REQUIRED) {
    const others = green().filter(r => r.name !== name)
    assert.equal(mergeStep(others).merged, false, `${name} missing`)
    assert.equal(mergeStep([...others, run(name, 'success', 'push')]).merged, false, `${name} on the push alone`)
    assert.equal(mergeStep([...others, run(name, 'skipped')]).merged, false, `${name} skipped`)
    assert.equal(mergeStep([...green(), run(name, 'failure', 'push')]).merged, false, `${name} red on the push`)
  }
})
test('holds when there are more runs than it reads', () => {
  assert.equal(mergeStep(green(), { total: 101 }).merged, false)
})
test('leaves a pull request labelled keep for Krish', () => {
  assert.equal(mergeStep(green(), { labels: [{ name: 'keep' }] }).merged, false)
  assert.equal(mergeStep(green(), { labels: [{ name: 'other' }] }).merged, true)
})
test('every workflow that checks a pull request is watched and required, and the merge is pinned to the commit checked', () => {
  const checks = readdirSync('.github/workflows').map(f => readFileSync(join('.github/workflows', f), 'utf8'))
    .filter(text => /\n {2}pull_request:/.test(text)).map(text => /^name: (.+)$/m.exec(text)![1].trim()).sort()
  assert.deepEqual([...REQUIRED].sort(), checks)
  assert.deepEqual(JSON.parse(/\n {4}workflows: (\[[^\n]*\])\n/.exec(WORKFLOW)![1]), REQUIRED)
  assert.match(WORKFLOW, /gh pr merge "\$pr"[^\n]* --match-head-commit "\$SHA"\n/)
})
