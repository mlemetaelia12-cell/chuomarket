const checks = [
  { name: 'Production website', detail: 'https://chuobasket.vercel.app', state: 'Awaiting configuration' },
  { name: 'Neon database', detail: 'Read-only health probe', state: 'Not connected' },
  { name: 'Cloudflare R2', detail: 'Bucket access probe', state: 'Not connected' },
  { name: 'Application APIs', detail: 'Login, products, messaging, voice notes', state: 'Not configured' },
  { name: 'AI incident diagnosis', detail: 'Triage and safe remediation proposals', state: 'Guarded / pending setup' },
  { name: 'Alert delivery', detail: 'Email or Telegram notifications', state: 'Not configured' },
];

export default function Home() {
  return <main className="shell">
    <header className="top"><div className="brand">BRELL COMPANY / OPERATIONS</div><span className="pill">FOUNDATION · NOT LIVE MONITORING</span></header>
    <section className="hero"><p className="brand">CHUOBASKET GUARDIAN</p><h1>Your marketplace’s independent safety watch.</h1><p className="muted">A separate control plane for uptime, database, storage, application errors and AI-assisted incident response. Production remains isolated while the Guardian is being configured.</p></section>
    <section className="grid">{checks.map((item) => <article className="tile" key={item.name}><small>{item.name}</small><div className="value">{item.state}</div><p className="muted">{item.detail}</p></article>)}</section>
    <aside className="note"><strong>Safety policy:</strong> Guardian starts in observe-only mode. It may diagnose and prepare reversible fixes, but production deployments, database writes or migrations, deletion, credential changes and account/security changes require explicit owner approval.</aside>
    <footer>Independent service · Production changes disabled by default · Monitoring status will appear only after probes and alert delivery are configured.</footer>
  </main>;
}
