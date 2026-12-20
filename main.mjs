// Fast CSV deduplication for Node.
// The first line is treated as the header and is always kept verbatim.
// Every later line is emitted only the first time it appears, so the
// original row order is preserved while later duplicates are dropped.

import fs from 'node:fs';
import path from 'node:path';

const INPUT_DIR = '/input';
const OUTPUT_DIR = '/output';

/** Split raw text into lines, discarding one trailing empty line. */
function toLines(rawText) {
  const parts = rawText.split('\n');
  if (parts.length > 0 && parts[parts.length - 1] === '') {
    parts.pop();
  }
  return parts;
}

/** Remove a single carriage return left over from CRLF line endings. */
function withoutCarriageReturn(line) {
  return line.endsWith('\r') ? line.slice(0, -1) : line;
}

/**
 * Deduplicate the body rows of one CSV document.
 * Returns an empty string for empty input; otherwise the header plus
 * each distinct body row, terminated by a final newline.
 */
function dedupeCsv(rawText) {
  const rows = toLines(rawText);
  if (rows.length === 0) {
    return '';
  }

  const [header, ...body] = rows;
  return [header, ...collectFirstOccurrences(body)].join('\n') + '\n';
}

/** Keep each distinct body row once, in first-seen order. */
function collectFirstOccurrences(bodyRows) {
  const alreadyEmitted = new Set();
  const kept = [];

  for (const rawRow of bodyRows) {
    const row = withoutCarriageReturn(rawRow);
    if (alreadyEmitted.has(row)) {
      continue;
    }
    alreadyEmitted.add(row);
    kept.push(row);
  }

  return kept;
}

/** Judge mode: transform every /input/*.in file into /output/*.out. */
function runBatchMode() {
  const entries = fs.readdirSync(INPUT_DIR);
  for (const entryName of entries) {
    if (!entryName.endsWith('.in')) {
      continue;
    }
    const sourcePath = path.join(INPUT_DIR, entryName);
    const targetName = entryName.slice(0, -'.in'.length) + '.out';
    const targetPath = path.join(OUTPUT_DIR, targetName);
    const contents = fs.readFileSync(sourcePath, 'utf8');
    fs.writeFileSync(targetPath, dedupeCsv(contents));
  }
}

/** Local mode: read all of stdin and write the result to stdout. */
function runStdinMode() {
  const stdinText = fs.readFileSync(0, 'utf8');
  process.stdout.write(dedupeCsv(stdinText));
}

function main() {
  if (fs.existsSync(INPUT_DIR)) {
    runBatchMode();
  } else {
    runStdinMode();
  }
}

main();
