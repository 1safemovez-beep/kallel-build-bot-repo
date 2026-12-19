// Shared signing-certificate helpers for the Sign step and the Play push.
// Android shows fingerprints as uppercase hex pairs separated by colons.

export function colonHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(':');
}

export function certificateText({ project, version, versionCode, pkg, sha1, sha256, googleCerts }) {
  const lines = [
    'BuildBot Studio signing certificate',
    '===================================',
    `Project: ${project.name}`,
    `Package name: ${pkg}`,
    `Version: ${version} (versionCode ${versionCode})`,
    `Signing: ${googleCerts && googleCerts.length
      ? 'Google Play App Signing (upload key enrolled)'
      : 'Personal keystore, password-protected'}`,
    'Keystore alias: buildbot-upload',
    'Key algorithm: RSA 4096 · SHA256withRSA',
    'Validity: 25 years',
    `SHA-1: ${sha1 || 'pending'}`,
    `SHA-256: ${sha256 || 'pending'}`,
  ];

  if (googleCerts && googleCerts.length) {
    lines.push('', 'Certificates held by Google Play:');
    for (const c of googleCerts) {
      lines.push(`  ${c.type === 'UPLOAD' ? 'Upload key' : 'App signing key'}`);
      lines.push(`    SHA-1:   ${c.sha1}`);
      lines.push(`    SHA-256: ${c.sha256}`);
    }
  }

  lines.push(
    '',
    `Issued: ${new Date().toISOString()}`,
    'Keep this file with your keystore password. BuildBot never stores the password itself.',
  );

  return lines.join('\n') + '\n';
}