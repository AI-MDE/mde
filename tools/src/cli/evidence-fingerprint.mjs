// The Evidence Package's fingerprint: `mde verify` writes evidence/README.md and package.json
// whole, and stamps package.json with a fingerprint of both, so a page edited afterwards by hand
// (by a person or an agent) is told apart from what the run produced. The Workbench's Evidence
// dashboard and the next `mde verify` check it.
import crypto from 'node:crypto';

/** The fingerprint of the page (README text) and its data (package.json, without the fingerprint). */
export function evidenceFingerprint(readme, pkg) {
  const { fingerprint, ...data } = pkg || {};
  return crypto.createHash('sha256').update(String(readme || '').replace(/\r\n/g, '\n')).update('\0').update(JSON.stringify(data)).digest('hex');
}

/** Whether the page and its data are as `mde verify` wrote them; null when they carry no fingerprint (an older run). */
export function evidenceUnchanged(readme, pkg) {
  if (!pkg?.fingerprint) return null;
  return evidenceFingerprint(readme, pkg) === pkg.fingerprint;
}
