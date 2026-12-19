import { sha256Hex } from './zip.ts';

export const MAX_BUNDLE_BYTES = 25 * 1024 * 1024;
export const MISSING_BUNDLE = 'No compiled, signed Android App Bundle is attached. The old generated archive contains planning files, not an Android app. Attach the real signed .aab in Google Play publishing before continuing.';

function invalid(message) {
  return Object.assign(new Error(message), { status: 422, code: 'INVALID_ANDROID_BUNDLE' });
}

// Inspect the ZIP directory, not a filename or a wizard step. This is a
// structural check only; Google performs signature and Android validation.
export function inspectNativeBundle(bytes) {
  if (bytes.length < 22 || bytes.length > MAX_BUNDLE_BYTES) throw invalid('Choose a signed .aab file up to 25 MB.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  const stop = Math.max(0, end - 65535);
  while (end >= stop && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < stop) throw invalid('This file is not a readable Android bundle ZIP.');
  const count = view.getUint16(end + 10, true);
  let offset = view.getUint32(end + 16, true);
  if (!count || count > 20000) throw invalid('The bundle directory is empty or too large.');
  const names = [];
  for (let i = 0; i < count; i++) {
    if (offset + 46 > end || view.getUint32(offset, true) !== 0x02014b50) throw invalid('The bundle has a damaged ZIP directory.');
    const length = view.getUint16(offset + 28, true);
    const next = offset + 46 + length + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
    if (next > end) throw invalid('The bundle has a damaged ZIP entry.');
    names.push(new TextDecoder().decode(bytes.subarray(offset + 46, offset + 46 + length)));
    offset = next;
  }
  if (!names.includes('BundleConfig.pb') || !names.includes('base/manifest/AndroidManifest.xml') || !names.some(n => /^base\/(dex\/classes\d*\.dex|lib\/.+\.so)$/.test(n))) {
    throw invalid('This archive is not a compiled Android app: BundleConfig.pb, the base manifest and compiled app code are required. Renaming a source ZIP to .aab does not build an app.');
  }
  if (!names.some(n => /^META-INF\/.+\.SF$/i.test(n)) || !names.some(n => /^META-INF\/.+\.(RSA|DSA|EC)$/i.test(n))) {
    throw invalid('This Android bundle is unsigned. Sign it with the app’s real upload keystore in the native build tool, then attach the signed .aab.');
  }
  return names;
}

export async function loadNativeBundle(base44, fileUri, expectedSha = '') {
  if (typeof fileUri !== 'string' || !fileUri || fileUri.length > 2048 || /^https?:/i.test(fileUri)) {
    throw Object.assign(new Error(MISSING_BUNDLE), { status: 409, code: 'COMPILED_AAB_REQUIRED' });
  }
  const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: fileUri });
  const response = await fetch(signed_url, { signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw Object.assign(new Error('The attached AAB cannot be opened. Attach the signed file again.'), { status: 409 });
  if (Number(response.headers.get('content-length')) > MAX_BUNDLE_BYTES) throw invalid('Choose a signed .aab file up to 25 MB.');
  const bytes = new Uint8Array(await response.arrayBuffer());
  const files = inspectNativeBundle(bytes);
  const sha256 = await sha256Hex(bytes);
  if (expectedSha && sha256 !== expectedSha) throw invalid('The attached AAB no longer matches its saved checksum. Attach the intended signed build again.');
  return { bytes, files, sha256, sizeKb: Math.ceil(bytes.length / 1024) };
}