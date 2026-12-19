// Shared Google setup knowledge for Kallel's builds.
//
// Every build ships the same Google wiring BuildBot Studio itself uses: a Play
// Console app, a Google Cloud project with the Android Publisher API, a service
// account key for publishing, an Android OAuth client tied to the upload-key
// SHA-1, and the assetlinks.json digital asset link for the TWA wrapper.
// `googleSetupDoc` writes that guide into the generated repository, so the
// person (or AI) picking the build up has every value and every step in one file.

function slugifyName(name) {
  return (name || "app").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "app";
}

export function packageNameFor(project) {
  const slug = slugifyName(project && project.name);
  return "com.buildbot." + (slug.replace(/-/g, "") || "app");
}

export function googleSetupDoc(project, release, revision) {
  const pkg = packageNameFor(project);
  const version = (release && release.version) || `v${project.version_code || 1}.0.0`;
  const versionCode = (release && release.version_code) || project.version_code || 1;
  const sha1 = (project && project.keystore_sha1) || "";
  const sha256 = (project && project.keystore_sha256) || "";
  const fingerprintRows = [
    `| Upload key SHA-1 | \`${sha1 || "pending — lock the keystore in the Sign step"}\` |`,
    `| Upload key SHA-256 | \`${sha256 || "pending — lock the keystore in the Sign step"}\` |`,
  ].join("\n");

  return `# Google setup — ${project.name}

This build is wired for Google Play. Every value below is filled in from the
build itself; copy them straight into Google's forms.

| Field | Value |
| --- | --- |
| App name | ${project.name} |
| Package name | \`${pkg}\` |
| Version | ${version} (versionCode ${versionCode}) |
| Signing mode | ${project.signing_mode === "personal" ? "Personal keystore (password-protected)" : "Google Play App Signing"} |
${fingerprintRows}
| Bundle SHA-256 | \`${(release && release.sha256) || (revision && revision.sha256) || "pending"}\` |

## 1. Google Play Console

1. Open https://play.google.com/console, then **Create app** with the package name \`${pkg}\`.
2. Fill **Store listing**: app name (30 characters max), short description (80), full description (4000), icon 512×512, feature graphic 1024×500, at least 2 phone screenshots.
3. **App content**: privacy policy URL, data safety form, content rating questionnaire, target audience.
4. **Testing → Internal testing**: add the 12 tester emails Play requires, then create the release.
5. Promote the same bundle to **Closed (alpha/beta)** and finally **Production** with a staged rollout (start at 10%).

## 2. Google Cloud project

1. Open https://console.cloud.google.com and create a project for this app.
2. **APIs & Services → Library**: enable **Google Play Android Developer API**.
3. **IAM & Admin → Service accounts**: create a service account, then add a **JSON key**.
4. In Play Console → **Users and permissions**, invite that service-account email and grant release permissions (edit and release to testing tracks, manage store presence).
5. Paste the JSON key into BuildBot Studio's Settings → Secrets as \`GOOGLE_PLAY_SERVICE_ACCOUNT_JSON\`, so publishing runs on your behalf.

## 3. Google OAuth (sign-in and tester forms)

1. **APIs & Services → OAuth consent screen**: fill the app name, support email and authorised domains, then publish.
2. **Credentials → Create credentials → OAuth client ID → Android**: package name \`${pkg}\` plus the upload-key **SHA-1** above. Every new signing key needs a new Android client.
3. For tester feedback forms, also create a **Web application** client and put its ID and secret in Settings → Secrets (\`GOOGLE_OAUTH_CLIENT_ID\`, \`GOOGLE_OAUTH_CLIENT_SECRET\`), then connect the Google account in the wizard's tester feedback card.

## 4. Digital asset links (Trusted Web Activity)

Serve \`https://<your-domain>/.well-known/assetlinks.json\` with the app's
signing **SHA-256** above:

\`\`\`json
[
  {
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
      "namespace": "android_app",
      "package_name": "${pkg}",
      "sha256_cert_fingerprints": ["${sha256 ? sha256.replace(/:/g, "") : "<SHA-256 without colons>"}"]
    }
  }
]
\`\`\`

Play verifies this link when the TWA opens full-screen instead of showing a URL bar.

## 5. Before you ship

- [ ] Package name matches on Play Console, the OAuth Android client and assetlinks.json
- [ ] Upload key fingerprints copied from the Sign step (SHA-1 and SHA-256)
- [ ] Service-account key saved in Secrets and invited in Play Console
- [ ] Privacy policy URL live and public
- [ ] Data safety and content rating forms complete
- [ ] 12 internal testers added and a build installed from the internal track
`;
}