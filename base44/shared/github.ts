// Resolves a GitHub token for the app's sync functions:
// 1. the current app user's own connection ("GitHub Release Push"), if connected;
// 2. otherwise the builder's workspace-authorized connection (BYO_SHARED);
// 3. otherwise the app-level shared connection authorized by the builder.
// Returns null when none is available.
const CONNECTOR_ID = '6acaff2b51f272032e403783';

export async function getGithubToken(base44) {
  try {
    const conn = await base44.asServiceRole.connectors.getCurrentAppUserConnection(CONNECTOR_ID);
    if (conn && conn.accessToken) return conn.accessToken;
  } catch (_e) {
    // fall through to the builder-level connections
  }
  try {
    const ws = await base44.asServiceRole.connectors.getWorkspaceConnection(CONNECTOR_ID);
    if (ws && ws.accessToken) return ws.accessToken;
  } catch (_e) {
    // fall through to the shared connection
  }
  const shared = await base44.asServiceRole.connectors.getConnection('github');
  return shared && shared.accessToken ? shared.accessToken : null;
}