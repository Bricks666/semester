import { sitePath } from '../site.ts';
import { addProgram, backup, describeProgram, programArchive } from '../model/workspace.ts';
import type { TransferArchive } from '../model/phone-transfer.ts';
import type { SavedProgram } from '../model/types.ts';

async function exampleCatalog(): Promise<unknown> {
  const response = await fetch(sitePath('example-program.json'));
  if (!response.ok) throw Error('The example curriculum is unavailable.');
  return response.json();
}

async function qrCode(link: string) {
  if (link.length > 2331) return;
  const { encode } = await import('uqr');
  const { data } = encode(link, { ecc: 'M', border: 4 });
  const path = data.flatMap((row, y) => row.flatMap((dark, x) => dark ? [`M${x} ${y}h1v1h-1z`] : [])).join('');
  return { size: data.length, path };
}

export async function prepareTransfer(plan: SavedProgram, href: string) {
  const { fullTransfer, compactTransfer } = await import('../model/phone-transfer.ts');
  const url = new URL(sitePath(), href);
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  const archive = programArchive(plan);
  const fragment = await fullTransfer(archive);
  const link = url.href + fragment;
  let qr;
  try {
    if (link.length <= 2331) qr = await qrCode(link);
    else {
      const compact = await compactTransfer(archive, await exampleCatalog());
      if (compact) qr = await qrCode(url.href + compact);
    }
  } catch {
    // The complete link and JSON backup are usable if QR generation fails.
  }
  return { link, qr, loopback };
}

export async function previewTransfer(fragment: string) {
  const { readTransfer } = await import('../model/phone-transfer.ts');
  const archive = await readTransfer(fragment, exampleCatalog);
  return { archive, ...describeProgram(archive.backup) };
}

export function importTransfer(archive: TransferArchive) {
  addProgram(archive.backup, archive.name);
}

export function downloadBackup(plan?: SavedProgram) {
  const { name, content } = backup(plan);
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
