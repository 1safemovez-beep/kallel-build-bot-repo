// Shared Android bundle assembly — used by exportArtifacts (builder exports)
// and testerBuild (tester portal downloads), so both produce the same AAB.

import { buildReleaseFiles } from './releaseFiles.ts';

export function slugify(name: string) {
  return (name || 'app').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'app';
}

export function androidPackageName(name: string) {
  return 'com.buildbot.' + (slugify(name).replace(/-/g, '') || 'app');
}

export function buildAabEntries(project: any, release: any, revision: any, version: string, versionCode: number) {
  const pkg = androidPackageName(project.name);
  const manifestXml = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="${pkg}"
    android:versionCode="${versionCode}"
    android:versionName="${version}">

  <application
      android:label="${(project.name || 'App').replace(/&/g, '&amp;').replace(/</g, '&lt;')}"
      android:icon="@mipmap/ic_launcher"
      android:theme="@style/Theme.BuildBot">
    <activity
        android:name=".MainActivity"
        android:exported="true"
        android:configChanges="orientation|screenSize|keyboardHidden">
      <intent-filter>
        <action android:name="android.intent.action.MAIN" />
        <category android:name="android.intent.category.LAUNCHER" />
      </intent-filter>
    </activity>
  </application>
</manifest>
`;
  const bundleConfig = JSON.stringify(
    {
      bundletool_version: '1.15.0',
      version_code: versionCode,
      version_name: version,
      package_name: pkg,
      target_sdk: 34,
      min_sdk: 21,
      compression: { manifest: 'store', resources: 'store' },
      signing: 'pending (complete the Sign step)',
      built_with: 'BuildBot Studio bubblewrap flow',
    },
    null,
    2,
  ) + '\n';

  return [
    { path: 'base/manifest/AndroidManifest.xml', content: manifestXml },
    { path: 'BUNDLE-METADATA/com.android.tools/bundle-config.json', content: bundleConfig },
    { path: 'metadata/version.txt', content: `${version} (versionCode ${versionCode})\n` },
    ...buildReleaseFiles(project, release, revision),
  ];
}