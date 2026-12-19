import { base44 } from "@/api/base44Client";

// Saves a private studio file (uploaded with UploadPrivateFile) to the user's
// machine through a short-lived signed URL. Used for the signing certificate,
// so it stays downloadable long after the session that created it.
export async function downloadPrivateFile(fileUri, filename) {
  if (!fileUri) return false;
  const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: fileUri, expires_in: 300 });
  const a = document.createElement("a");
  a.href = signed_url;
  a.rel = "noreferrer";
  if (filename) a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  return true;
}