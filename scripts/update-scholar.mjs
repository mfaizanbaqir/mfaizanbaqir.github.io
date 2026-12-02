import { readFile, writeFile } from 'node:fs/promises';

// Refreshes data/scholar.json from the public Google Scholar profile.
// Google Scholar often blocks requests from cloud runners (HTTP 429/403 or a captcha page).
// In that case the script retries, then keeps the existing numbers and exits successfully,
// so a blocked day never marks the workflow as failed.

const dataPath = new URL('../data/scholar.json', import.meta.url);
const current = JSON.parse(await readFile(dataPath, 'utf8'));
const profileUrl = current.profileUrl ||
  `https://scholar.google.com/citations?hl=en&user=${encodeURIComponent(current.scholarId)}`;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchMetrics() {
  const response = await fetch(profileUrl, {
    headers: {
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
      'accept-language': 'en-US,en;q=0.9',
      accept: 'text/html,application/xhtml+xml'
    }
  });
  if (!response.ok) throw new Error(`Google Scholar returned HTTP ${response.status}`);
  const html = await response.text();
  const metrics = [...html.matchAll(/<td[^>]*class="gsc_rsb_std"[^>]*>([\d,]+)<\/td>/g)]
    .map((match) => Number(match[1].replaceAll(',', '')));
  if (metrics.length < 5 || metrics.some((value) => !Number.isFinite(value))) {
    throw new Error('Google Scholar did not return the metrics table (probably a captcha page).');
  }
  return metrics;
}

let metrics = null;
for (let attempt = 1; attempt <= 3 && !metrics; attempt++) {
  try {
    metrics = await fetchMetrics();
  } catch (error) {
    console.log(`Attempt ${attempt}: ${error.message}`);
    if (attempt < 3) await sleep(20000 * attempt);
  }
}

if (!metrics) {
  console.log(`::warning::Google Scholar blocked this run; keeping the existing metrics (${current.citations} citations, h-index ${current.hIndex}).`);
  process.exit(0);
}

const next = {
  citations: metrics[0],
  hIndex: metrics[2],
  i10Index: metrics[4],
  scholarId: current.scholarId,
  profileUrl,
  updated: new Date().toISOString().slice(0, 10)
};

// never let a bad page lower the numbers shown on the site
if (next.citations < current.citations) {
  console.log(`::warning::Scholar returned fewer citations (${next.citations}) than stored (${current.citations}); keeping the stored metrics.`);
  process.exit(0);
}

await writeFile(dataPath, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
console.log(`Scholar metrics updated: ${next.citations} citations, h-index ${next.hIndex}, i10-index ${next.i10Index}`);
