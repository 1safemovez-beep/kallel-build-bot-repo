// Shared parser for the Google Play service account key secret.
//
// The key is pasted by hand into Settings → Secrets, so it arrives in many
// shapes: the raw file contents, wrapped in quotes, base64-encoded, or with
// escaped newlines. Normalize those before parsing, and report precisely what
// is wrong (never the secret value itself) so the UI can say what to fix.

export type ServiceAccountResult = {
  key: Record<string, any> | null;
  // Human-readable, actionable reason when key is null.
  error: string | null;
  // Diagnostic flags — booleans/lengths only, safe to return or log.
  present: boolean;
  length: number;
  parses: boolean;
  missingFields: string[];
};

function tryParse(text: string): Record<string, any> | null {
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (_e) {
    return null;
  }
}

export function parseServiceAccountKey(raw: string | null | undefined): ServiceAccountResult {
  const original = String(raw ?? '');
  const result: ServiceAccountResult = {
    key: null,
    error: null,
    present: original.trim().length > 0,
    length: original.length,
    parses: false,
    missingFields: [],
  };

  if (!result.present) {
    result.error = 'The Google Play service account key is not set yet. Paste the JSON key in Settings (Secrets) under GOOGLE_PLAY_SERVICE_ACCOUNT_JSON, then try again.';
    return result;
  }

  const trimmed = original.trim();
  const candidates: string[] = [trimmed];

  // Wrapped in quotes (a JSON-encoded string holding the JSON).
  const unquoted = trimmed.replace(/^['"]+/, '').replace(/['"]+$/, '').trim();
  if (unquoted !== trimmed) candidates.push(unquoted);

  // Base64-encoded file contents.
  const unquotedB64 = tryParse(unquoted) ? null : Buffer.from(unquoted, 'base64').toString('utf8').trim();
  if (unquotedB64 && unquotedB64.startsWith('{')) candidates.push(unquotedB64);

  let parsed: Record<string, any> | null = null;
  for (const candidate of candidates) {
    const p = tryParse(candidate);
    if (p) {
      parsed = p;
      break;
    }
  }

  if (!parsed) {
    result.error = `The service account key saved in Settings is not JSON (it is ${result.length} characters, and a real key file is about 2,300). Re-copy the whole downloaded .json file — including the opening and closing braces — and save it under GOOGLE_PLAY_SERVICE_ACCOUNT_JSON again.`;
    return result;
  }

  result.parses = true;
  const missing: string[] = [];
  if (!parsed.client_email) missing.push('client_email');
  if (!parsed.private_key) missing.push('private_key');
  result.missingFields = missing;

  if (missing.length) {
    result.error = `The saved key JSON is missing ${missing.join(' and ')}. Paste the full contents of the service account key file Google gave you (it must include client_email and private_key).`;
    return result;
  }

  result.key = parsed;
  return result;
}