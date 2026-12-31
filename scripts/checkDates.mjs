// Checks permit dates on Recreation.gov and wakes Claude only when something
// needs attention. Run by .github/workflows/date-check.yml.
//
//   node scripts/checkDates.mjs check       the normal check
//   node scripts/checkDates.mjs everything  the same, for all permits today
//   node scripts/checkDates.mjs pretend     send a made-up change, to test delivery
//   node scripts/checkDates.mjs test-email  only send the test email, without Claude
//   node scripts/checkDates.mjs test-ring   only prove that Claude answers
//   node scripts/checkDates.mjs save        rewrite the saved copy (run by hand)

import { readFile, writeFile } from 'node:fs/promises'
import { PERMITS, dataUrl, describe, findingsFor, fingerprint, permitsToCheck, readDates } from './dateCheck.js'

const SAVED = new URL('./saved-dates.json', import.meta.url)
const env = process.env
const mode = process.argv[2] ?? 'check'
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date())
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function fetchDates(id) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(dataUrl(id), {
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
        signal: AbortSignal.timeout(20000),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return readDates(await res.json(), id)
    } catch (err) {
      if (attempt === 3) throw err
      await wait(attempt * 3000)
    }
  }
}

async function fetchAll(ids) {
  const live = {}
  const failed = []
  for (const id of ids) {
    try {
      live[id] = await fetchDates(id)
    } catch (err) {
      console.log(`${PERMITS[id]}: ${err.message}`)
      failed.push(id)
    }
    await wait(500)
  }
  return { live, failed }
}

async function github(path, options = {}) {
  const res = await fetch(`https://api.github.com/repos/${env.GITHUB_REPOSITORY}/${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json' },
  })
  if (!res.ok) throw new Error(`GitHub ${path}: HTTP ${res.status}`)
  return res.status === 204 ? null : res.json()
}

// Rings the doorbell. The message only says where to look: Claude checks the
// run on GitHub and rereads the listings itself.
async function wakeClaude(kind, findings = []) {
  if (!env.CLAUDE_DATE_CHECK_CODE || !env.CLAUDE_DATE_CHECK_TASK) {
    throw new Error('The code or task ID for waking Claude is missing. See "Permit date checks" in the README.')
  }
  const sources = findings.map((f) => dataUrl(f.id))
  const text = JSON.stringify({ kind, run_id: env.GITHUB_RUN_ID, date: today, findings, sources }, null, 2)
  const url = `https://api.anthropic.com/v1/claude_code/routines/${env.CLAUDE_DATE_CHECK_TASK}/fire`
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.CLAUDE_DATE_CHECK_CODE}`,
      'anthropic-version': '2023-06-01',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text: text.slice(0, 60000) }),
  })
  if (!res.ok) throw new Error(`Claude did not answer: HTTP ${res.status}`)
  console.log(`Claude answered (${kind}).`)
}

async function previousCheckFailed() {
  const { workflow_runs: runs } = await github(
    'actions/workflows/date-check.yml/runs?branch=main&status=completed&event=schedule&per_page=1'
  )
  return runs[0]?.conclusion === 'failure'
}

// Reported findings are kept as GitHub issues, so nothing is reported twice.
// Only issues written by this workflow count, because anyone can open one here.
async function reportedIssues() {
  const issues = await github('issues?creator=github-actions%5Bbot%5D&state=all&per_page=100')
  return issues.filter((i) => i.body?.includes('<!-- date-check:'))
}
const marker = (finding) => `<!-- date-check:${fingerprint(finding)} -->`

// Mentioning the repo's owner makes GitHub email them the whole text. Assigning
// them instead sends an email that only says "Assigned".
const openIssue = (title, paragraphs) =>
  github('issues', {
    method: 'POST',
    body: JSON.stringify({ title, body: [...paragraphs, `For @${env.GITHUB_REPOSITORY_OWNER}`].join('\n\n') }),
  })

async function check(everything) {
  const saved = JSON.parse(await readFile(SAVED, 'utf8'))
  const ids = permitsToCheck(today, saved, everything)
  if (ids.length === 0) {
    console.log('Nothing is due today.')
    return
  }
  const { live, failed } = await fetchAll(ids)
  const findings = findingsFor(today, saved, live)
  if (failed.length > 0 && (await previousCheckFailed())) {
    findings.push(...failed.map((id) => ({ kind: 'unreadable', id, permit: PERMITS[id] })))
  }
  console.log(`Checked ${ids.length} permits, ${findings.length} findings.`)
  findings.forEach((f) => console.log(describe(f)))

  const issues = await reportedIssues()
  const fresh = findings.filter((f) => !issues.some((i) => i.body.includes(marker(f))))
  if (fresh.length > 0) {
    // Wake Claude first. If that fails, no issue is saved and the next check tries again.
    await wakeClaude('findings', fresh)
    await openIssue(
      `Permit dates to review: ${[...new Set(fresh.map((f) => f.permit))].join(', ')}`,
      [
        ...fresh.map(describe),
        'Claude is preparing an update with a preview, and will post it in the Permit Scout project. This issue closes itself once the app matches the listing.',
        ...fresh.map(marker),
      ]
    )
  } else if (findings.length > 0) {
    console.log('Already reported.')
  }

  // Close issues that a full check no longer finds.
  if (failed.length === 0 && ids.length === Object.keys(PERMITS).length) {
    const current = findings.map(marker)
    for (const issue of issues) {
      if (issue.state === 'open' && !current.some((m) => issue.body.includes(m))) {
        await github(`issues/${issue.number}`, { method: 'PATCH', body: JSON.stringify({ state: 'closed' }) })
      }
    }
  }
  if (failed.length > 0) throw new Error(`${failed.length} listings couldn't be read.`)
}

async function save() {
  const { live, failed } = await fetchAll(Object.keys(PERMITS))
  if (failed.length > 0) throw new Error('Nothing saved, because some listings could not be read.')
  await writeFile(SAVED, `${JSON.stringify(live, null, 2)}\n`)
}

const PRETEND = {
  kind: 'changed',
  id: '4675311',
  permit: PERMITS[4675311],
  removed: [],
  added: [{ start: 'April 6, 2027', end: '', what: 'MADE UP FOR A TEST: overnight permits go on sale' }],
}

const testEmail = () =>
  openIssue('[Test] Permit dates to review: Central Cascades', [
    'This is a test of the email. The date below is made up. You can close this issue.',
    describe(PRETEND),
  ])

const actions = {
  check: () => check(false),
  everything: () => check(true),
  pretend: async () => {
    console.log(describe(PRETEND))
    await wakeClaude('pretend', [PRETEND])
    await testEmail()
  },
  'test-email': () => testEmail(),
  'test-ring': () => wakeClaude('test-ring'),
  save,
}
try {
  if (!actions[mode]) throw new Error(`Unknown mode: ${mode}`)
  await actions[mode]()
} catch (err) {
  console.error(err.message)
  process.exitCode = 1
}
