import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { compactTransfer, fullTransfer, readTransfer, type TransferArchive } from '../src/model/phone-transfer.ts';
import { encode } from 'uqr';

const example = JSON.parse(readFileSync(new URL('../public/example-program.json', import.meta.url), 'utf8'));
const moved = structuredClone(example);
const group = moved.modules[0].groups[0];
group.books[0].semesters = [0, 2];
group.books[0].transferCredit = true;
group.plannerSlots = [[0], [2]];
moved.plannerSemesters = 9;
moved.emptySemesters = [9];

const archive = {
  name: 'ჩემი გეგმა',
  backup: {
    format: 'semester-backup-v5',
    raw: moved,
    selected: ['12'],
    statuses: { 12: 'finished' },
    occurrenceStatuses: { 12: { 0: 'finished', 2: 'ongoing' } },
    optionalSlots: { 13: ['12', null] },
    scores: { 12: 95 },
    expectedScores: { 12: 93 },
    gradingBands: [{ label: 'A', min: 91, points: 4 }],
  },
} satisfies TransferArchive & { backup: Record<string, unknown> };
const baseline = async () => example;

const full = await fullTransfer(archive);
assert.deepEqual(await readTransfer(full, async () => assert.fail('Full links should be self-contained')), archive);
const compact = await compactTransfer(archive, example);
assert.ok(compact.length < full.length);
assert.ok(encode('https://example.com/semester/' + compact, { ecc: 'M' }).size <= 177);
assert.deepEqual(await readTransfer(compact, baseline), archive);
await assert.rejects(readTransfer(compact, async () => ({})), /original example curriculum/);
await assert.rejects(readTransfer(full.slice(0, -5), baseline), /invalid or unsupported/);
await assert.rejects(readTransfer('#transfer=9.abc', baseline), /invalid or unsupported/);

const oversized = {
  ...archive,
  backup: { ...archive.backup, raw: { modules: [], description: 'A'.repeat(2 * 1024 * 1024) } },
};
await assert.rejects(fullTransfer(oversized), /too large/);
const forged = '#transfer=1.' + gzipSync(JSON.stringify(oversized)).toString('base64url');
await assert.rejects(readTransfer(forged, baseline), /invalid or unsupported/);

console.log('PASS: self-contained and QR-size phone transfers preserve curriculum edits, grades and multilingual names; invalid and oversized links are rejected.');
