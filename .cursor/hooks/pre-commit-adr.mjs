#!/usr/bin/env node
/**
 * Cursor beforeShellExecution hook for `git commit`.
 *
 * 直近の成功したコミットを見る。タグが docs / style / refactor / test / perf 以外で、
 * src に linter や formatter 以外の変更があれば、permission を deny にして止める。
 * 合図はエージェントへのメッセージだけ。ADR のファイルは作らない。
 */

import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'

const SKIP_TAGS = new Set(['docs', 'style', 'refactor', 'test', 'perf'])
const MAX_LISTED_PATHS = 50

let responded = false
let eslintEnginePromise

function readStdin() {
  try {
    return readFileSync(0, 'utf8')
  } catch {
    return ''
  }
}

function parseInput(raw) {
  const text = raw.replace(/^\uFEFF/, '').trim()
  if (!text) return {}
  try {
    return JSON.parse(text)
  } catch {
    return {}
  }
}

function isGitCommitCommand(command) {
  if (!command || typeof command !== 'string') return false
  return /\bgit\s+commit\b/i.test(command)
}

function isHelpOrDryRun(command) {
  return /(?:^|\s)(?:-h|--help|--dry-run)(?:\s|$)/.test(command)
}

function respond(payload) {
  if (responded) return
  responded = true
  process.stdout.write(`${JSON.stringify(payload)}\n`, () => {
    process.exit(0)
  })
}

function failOpen(error) {
  const message = error instanceof Error ? error.message : String(error)
  respond({
    permission: 'allow',
    agent_message: `ADR 提案フックが失敗したため、コミットは止めていません。${message}`,
  })
}

function gitText(args) {
  const result = spawnSync('git', ['-c', 'core.quotepath=false', ...args], {
    encoding: 'utf8',
    cwd: process.cwd(),
    env: process.env,
    windowsHide: true,
    maxBuffer: 20 * 1024 * 1024,
  })
  return {
    ok: result.status === 0,
    stdout: result.stdout ?? '',
  }
}

function commitTag(subject) {
  const match = /^([a-z]+)(?:\([^)]*\))?!?:/.exec(subject.trim())
  return match?.[1] ?? ''
}

function messageFromCommand(command) {
  const long = /(?:^|\s)--message(?:=|\s+)(?:"([^"]*)"|'([^']*)'|(\S+))/
  const short = /(?:^|\s)-m(?:=|\s+)(?:"([^"]*)"|'([^']*)'|(\S+))/
  const match = long.exec(command) ?? short.exec(command)
  if (!match) return ''
  return match[1] ?? match[2] ?? match[3] ?? ''
}

function isSrc(filePath) {
  return filePath === 'src' || filePath.startsWith('src/')
}

function parseNameStatus(text) {
  const rows = []
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue
    const parts = line.split('\t')
    const status = parts[0] ?? ''
    if (status.startsWith('R') || status.startsWith('C')) {
      rows.push({ status: status[0], from: parts[1] ?? '', path: parts[2] ?? '' })
    } else {
      rows.push({ status: status[0], from: '', path: parts[1] ?? '' })
    }
  }
  return rows
}

function srcPathOf(row) {
  if (isSrc(row.path)) return row.path
  if (isSrc(row.from)) return row.from
  return ''
}

function showFile(spec, filePath) {
  if (!spec) return { ok: false, stdout: '' }
  if (spec.kind === 'index') return gitText(['show', `:${filePath}`])
  return gitText(['show', `${spec.rev}:${filePath}`])
}

function normalize(text) {
  return text.replace(/\r\n/g, '\n')
}

async function loadPrettier() {
  const loaded = await import('prettier')
  return loaded.default ?? loaded
}

async function eslintEngine() {
  if (!eslintEnginePromise) {
    eslintEnginePromise = import('eslint').then(
      ({ ESLint }) => new ESLint({ cwd: process.cwd(), fix: true }),
    )
  }
  return eslintEnginePromise
}

async function formatText(source, relPath) {
  const prettier = await loadPrettier()
  const filepath = path.resolve(process.cwd(), relPath)
  const config = await prettier.resolveConfig(filepath)
  return prettier.format(source, { ...(config ?? {}), filepath })
}

async function lintFix(source, relPath) {
  const engine = await eslintEngine()
  const filepath = path.resolve(process.cwd(), relPath)
  const results = await engine.lintText(source, { filePath: filepath, warnIgnored: false })
  return results[0]?.output ?? source
}

async function isToolOnlyChange(oldSpec, oldPath, newSpec, newPath) {
  const oldFile = showFile(oldSpec, oldPath)
  const newFile = showFile(newSpec, newPath)
  if (!oldFile.ok || !newFile.ok) return false
  if (oldFile.stdout.includes('\0') || newFile.stdout.includes('\0')) return false

  const newText = normalize(newFile.stdout)
  if (normalize(oldFile.stdout) === newText) return true

  try {
    const formatted = await formatText(oldFile.stdout, newPath)
    const linted = await lintFix(formatted, newPath)
    if (normalize(linted) === newText) return true
    const reformatted = await formatText(linted, newPath)
    return normalize(reformatted) === newText
  } catch {
    return false
  }
}

async function substantiveSrcPaths(rows, oldSpec, newSpec) {
  const paths = []
  for (const row of rows) {
    const rel = srcPathOf(row)
    if (!rel) continue
    if (row.status !== 'M') {
      paths.push(rel)
      continue
    }
    const onlyTools = await isToolOnlyChange(oldSpec, row.path, newSpec, row.path)
    if (!onlyTools) paths.push(row.path)
  }
  return paths
}

function rowsForCommit(rev) {
  const parent = gitText(['rev-parse', '--verify', `${rev}~1`])
  if (!parent.ok) {
    return {
      oldSpec: null,
      rows: parseNameStatus(
        gitText(['diff-tree', '-r', '--root', '-M', '--no-commit-id', '--name-status', rev]).stdout,
      ),
    }
  }
  const parentRev = parent.stdout.trim()
  return {
    oldSpec: { kind: 'rev', rev: parentRev },
    rows: parseNameStatus(gitText(['diff', '--name-status', '-M', parentRev, rev]).stdout),
  }
}

async function substantiveSrcInCommit(rev) {
  const { oldSpec, rows } = rowsForCommit(rev)
  return substantiveSrcPaths(rows, oldSpec, { kind: 'rev', rev })
}

async function owedByHead() {
  const subjectResult = gitText(['log', '-1', '--format=%s'])
  const hashResult = gitText(['rev-parse', '--short', 'HEAD'])
  if (!subjectResult.ok || !hashResult.ok) {
    return { owes: false, subject: '', hash: '', paths: [] }
  }
  const subject = subjectResult.stdout.replace(/\r?\n$/, '')
  const hash = hashResult.stdout.trim()
  const tag = commitTag(subject)
  if (SKIP_TAGS.has(tag)) return { owes: false, subject, hash, paths: [] }
  const paths = await substantiveSrcInCommit('HEAD')
  return { owes: paths.length > 0, subject, hash, paths }
}

async function stagedSubstantiveSrc() {
  const rows = parseNameStatus(gitText(['diff', '--cached', '--name-status', '-M']).stdout)
  return substantiveSrcPaths(rows, { kind: 'rev', rev: 'HEAD' }, { kind: 'index' })
}

function listedPaths(paths) {
  const shown = paths.slice(0, MAX_LISTED_PATHS).map((filePath) => `- ${filePath}`)
  if (paths.length > MAX_LISTED_PATHS) {
    shown.push(`- ほか ${paths.length - MAX_LISTED_PATHS} 件`)
  }
  return shown.join('\n')
}

function denyForAdr(owed) {
  respond({
    permission: 'deny',
    user_message: [
      `直近のコミット ${owed.hash}「${owed.subject}」は、タグが docs、style、refactor、test、perf 以外で、src に linter や formatter 以外の変更があります。`,
      'ADR の提案を先にするため、このコミットを止めました。',
      '文書だけのコミットは、この止めの対象にしていません。',
    ].join('\n'),
    agent_message: [
      'ADR 提案の合図です。フックは ADR のファイルを作っていません。',
      `対象のコミット: ${owed.hash} ${owed.subject}`,
      'src の対象ファイル:',
      listedPaths(owed.paths),
      '',
      'adr-dialogue の手順に戻ってください。',
      '最初の問いは「もう傾いている案はありますか」です。答えを待ってから次へ進んでください。',
      'ファイルを作るのは背景を聞き終えたあとで、置き場は docs/adr/、ステータスは proposed からです。',
      '決定案は出さないでください。コミットはしないでください。',
    ].join('\n'),
  })
}

async function main() {
  const input = parseInput(readStdin())
  const command = typeof input.command === 'string' ? input.command : ''
  if (!isGitCommitCommand(command) || isHelpOrDryRun(command)) {
    respond({ permission: 'allow' })
    return
  }

  const attemptedTag = commitTag(messageFromCommand(command))
  if (SKIP_TAGS.has(attemptedTag)) {
    respond({ permission: 'allow' })
    return
  }

  const owed = await owedByHead()
  if (!owed.owes) {
    respond({ permission: 'allow' })
    return
  }

  const staged = await stagedSubstantiveSrc()
  if (staged.length === 0) {
    respond({ permission: 'allow' })
    return
  }

  denyForAdr(owed)
}

function isDirectRun() {
  const entry = process.argv[1]
  if (!entry) return false
  return import.meta.url === pathToFileURL(path.resolve(entry)).href
}

if (isDirectRun()) {
  process.on('uncaughtException', failOpen)
  process.on('unhandledRejection', failOpen)
  main().catch(failOpen)
}
