// Shared Slack alert helper — base44/shared/slack.ts
//
// Best-effort dual-route Slack alerts: every alert is posted to BOTH
// 1. the builder's incoming webhook (SLACK_WEBHOOK_URL secret), and
// 2. the Slack Bot connector, to the admin-configured channel
//    (AppConfig key 'slack_bot_channel', e.g. "C1234567890" or "#alerts").
// Either route alone is enough; failures are logged, never thrown — an alert
// must never break the business flow that triggered it.

export async function notifySlack(db: any, text: string, channelOverride?: string): Promise<void> {
  // Route 1: incoming webhook.
  try {
    const url = Deno.env.get("SLACK_WEBHOOK_URL");
    if (url) {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) console.error("Slack webhook alert failed", res.status, await res.text());
    }
  } catch (err) {
    console.error("Slack webhook alert failed", err);
  }

  // Route 2: Slack Bot connector (chat.postMessage).
  try {
    const channel = channelOverride || (await db.entities.AppConfig.filter({ key: "slack_bot_channel" }, { limit: 1 }))?.[0]?.value;
    if (channel) {
      const { accessToken } = await db.connectors.getConnection("slackbot");
      const res = await fetch("https://slack.com/api/chat.postMessage", {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ channel, text, username: "Buildbot", icon_emoji: ":robot_face:" }),
      });
      const data = await res.json();
      if (!data.ok) console.error("Slack bot alert failed", data.error);
    }
  } catch (err) {
    console.error("Slack bot alert failed", err);
  }
}