// WebAuthn passkey helpers for the release gate.
// A passkey is registered once per user (platform authenticator: Touch ID,
// Face ID, Windows Hello, Android biometrics) and verified with
// userVerification:"required" at every release approval, so the browser
// itself enforces that the biometric gesture happened.

import { base44 } from "@/api/base44Client";

function bufferToB64url(buf) {
  const bytes = new Uint8Array(buf);
  let str = "";
  for (const b of bytes) str += String.fromCharCode(b);
  return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlToBytes(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes.buffer;
}

export const passkeysSupported = () =>
  typeof window !== "undefined" &&
  !!window.PublicKeyCredential &&
  !!navigator.credentials;

// Returns { credentialId, label } for the signed-in user (nulls if none yet).
export async function getPasskeyInfo() {
  try {
    const me = await base44.auth.me();
    return { credentialId: me.passkey_credential_id || null, label: me.passkey_label || null };
  } catch (_e) {
    return { credentialId: null, label: null };
  }
}

// One-time enrollment: prompts the device's biometric/passkey prompt and
// stores the credential id on the user record.
export async function registerPasskey(displayName) {
  const me = await base44.auth.me();
  const name = displayName || me.full_name || me.email;
  const cred = await navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: "BuildBot Studio" },
      user: {
        id: new TextEncoder().encode(me.id),
        name: me.email,
        displayName: name,
      },
      pubKeyCredParams: [
        { type: "public-key", alg: -7 }, // ES256
        { type: "public-key", alg: -257 }, // RS256
      ],
      authenticatorSelection: {
        authenticatorAttachment: "platform",
        userVerification: "required",
        residentKey: "preferred",
      },
      timeout: 60000,
      attestation: "none",
    },
  });
  const credentialId = bufferToB64url(cred.rawId);
  await base44.auth.updateMe({ passkey_credential_id: credentialId, passkey_label: name });
  return credentialId;
}

// Verification for the gate: resolves true only if the device's biometric
// (or screen lock) unlock succeeded for the registered credential.
export async function verifyPasskey(credentialId) {
  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      allowCredentials: [{ type: "public-key", id: b64urlToBytes(credentialId) }],
      userVerification: "required",
      timeout: 60000,
    },
  });
  return !!assertion;
}