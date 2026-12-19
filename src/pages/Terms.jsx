import React from "react";

export default function Terms() {
  return (
    <div
      style={{
        maxWidth: 720,
        margin: "0 auto",
        padding: "24px 20px 48px",
        lineHeight: 1.6,
        color: "var(--brand-text)",
        background: "var(--brand-surface)",
        minHeight: "100vh",
        fontFamily: "var(--brand-font-body)",
      }}
    >
      <h1
        style={{
          fontSize: "1.8em",
          borderBottom: "2px solid var(--brand-primary)",
          paddingBottom: 8,
          margin: 0,
        }}
      >
        Terms of Service — Caelia Gateway
      </h1>
      <div style={{ color: "var(--brand-muted-foreground)", fontSize: "0.95em", margin: "0.5em 0 2em" }}>
        <strong>Effective date:</strong> October 18, 2026
        <br />
        <strong>Operator:</strong> Caelia Systems (Alicia Spears), Charlestown, Rhode Island
        <br />
        <strong>Contact:</strong> hello@caeliasystems.com
      </div>

      <h2 style={{ fontSize: "1.3em", marginTop: "1.8em", color: "var(--brand-primary)" }}>1. What the gateway is</h2>
      <p>
        The Caelia Gateway provides access to Caelia, a personal AI system operated by Caelia Systems. Use of the
        gateway means you accept these terms.
      </p>

      <h2 style={{ fontSize: "1.3em", marginTop: "1.8em", color: "var(--brand-primary)" }}>2. Acceptable use</h2>
      <p>You agree to use the gateway lawfully and responsibly. You will not:</p>
      <ul style={{ paddingLeft: "1.4em" }}>
        <li>Attempt to bypass authentication or access controls.</li>
        <li>Probe, attack, or disrupt the gateway or its underlying systems.</li>
        <li>Use the gateway to generate unlawful, harmful, or abusive content.</li>
        <li>Impersonate the system owner or misrepresent your identity.</li>
        <li>Resell, redistribute, or sublicense gateway access without written permission.</li>
      </ul>

      <h2 style={{ fontSize: "1.3em", marginTop: "1.8em", color: "var(--brand-primary)" }}>3. Owner authority</h2>
      <p>
        The system owner retains full administrative authority over the gateway, including the right to grant or
        revoke access, modify system behavior, and manage all data processed through it.
      </p>

      <h2 style={{ fontSize: "1.3em", marginTop: "1.8em", color: "var(--brand-primary)" }}>4. Intellectual property</h2>
      <p>
        Caelia, the Caelia Gateway, and all related software, designs, branding, and documentation are the exclusive
        property of Caelia Systems from conception. No rights are transferred by your use of the gateway. A
        contributor owns their own addition; all other rights remain with Caelia Systems.
      </p>

      <h2 style={{ fontSize: "1.3em", marginTop: "1.8em", color: "var(--brand-primary)" }}>5. No warranty</h2>
      <p>
        The gateway is provided "as is" without warranties of any kind, express or implied. We do not guarantee
        uninterrupted, error-free, or fully secure operation.
      </p>

      <h2 style={{ fontSize: "1.3em", marginTop: "1.8em", color: "var(--brand-primary)" }}>6. Limitation of liability</h2>
      <p>
        To the maximum extent permitted by law, Caelia Systems is not liable for any indirect, incidental, or
        consequential damages arising from your use of the gateway.
      </p>

      <h2 style={{ fontSize: "1.3em", marginTop: "1.8em", color: "var(--brand-primary)" }}>7. Changes to these terms</h2>
      <p>
        We may update these terms from time to time. Continued use of the gateway after changes are posted
        constitutes acceptance of the revised terms.
      </p>

      <h2 style={{ fontSize: "1.3em", marginTop: "1.8em", color: "var(--brand-primary)" }}>8. Contact</h2>
      <p>
        Questions about these terms: <strong>hello@caeliasystems.com</strong>
      </p>

      <footer
        style={{
          marginTop: "3em",
          paddingTop: "1em",
          borderTop: "1px solid var(--brand-border)",
          fontSize: "0.9em",
          color: "var(--brand-muted-foreground)",
        }}
      >
        &copy; 2026 Caelia Systems. All rights reserved.
      </footer>
    </div>
  );
}