// HQ morning email. SendGrid (SENDGRID_API_KEY) or Resend (RESEND_API_KEY),
// whichever is set. Fail-soft: returns false, never throws into the run.
import type { HqReport, HqItem } from './types';

const esc = (s: string) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const TONE = { broken: '#9C3F1D', warning: '#986A14', good: '#46663F' } as const;

function item(i: HqItem, names: Map<string, string>): string {
  const facts = i.facts.length
    ? `<p style="margin:8px 0 0;font-size:13px;color:#5E5145">${i.facts.map(([k, v]) => `${esc(k)}: <b style="color:#2A2019">${esc(v)}</b>`).join(' &nbsp;|&nbsp; ')}</p>`
    : '';
  const action = i.action ? `<p style="margin:8px 0 0;font-size:14px;color:#2A2019">${esc(i.action)}${i.effort ? ` <span style="color:#6F6154">${esc(i.effort)}.</span>` : ''}</p>` : '';
  return `<tr><td style="padding:14px 0;border-bottom:1px solid #EADFCD">
    <p style="margin:0;font-size:12px;color:${TONE[i.tone]};font-weight:600">${i.rank ? `${i.rank}. ` : ''}${i.tone === 'broken' ? 'Broken' : i.tone === 'warning' ? 'Warning' : 'Good'} on ${esc(names.get(i.project) || 'the portfolio')}${i.reopened ? ' (still happening)' : ''}</p>
    <p style="margin:4px 0 0;font-size:16px;font-weight:600;color:#2A2019">${esc(i.title)}</p>
    <p style="margin:6px 0 0;font-size:14px;color:#5E5145;line-height:1.5">${esc(i.body)}</p>${facts}${action}
  </td></tr>`;
}

export function renderHqEmail(r: HqReport, appUrl: string): string {
  const names = new Map(r.projects.map((p) => [p.key, p.name]));
  const ranked = r.items.filter((i) => i.rank);
  const rest = r.items.filter((i) => !i.rank && i.tone !== 'good');
  const good = r.items.filter((i) => i.tone === 'good');
  const rows = r.projects
    .map((p) => `<tr><td style="padding:6px 8px 6px 0;font-size:13px;font-weight:600;color:#2A2019;white-space:nowrap">${esc(p.name)}</td><td style="padding:6px 0;font-size:13px;color:#5E5145">${esc(p.line)}</td></tr>`)
    .join('');
  const section = (title: string, list: HqItem[]) =>
    list.length ? `<h2 style="font-family:Georgia,serif;font-style:italic;font-weight:400;font-size:22px;margin:28px 0 4px;color:#2A2019">${title}</h2><table width="100%" cellpadding="0" cellspacing="0">${list.map((i) => item(i, names)).join('')}</table>` : '';
  return `<!doctype html><html><body style="margin:0;background:#F1E8DA;font-family:-apple-system,Segoe UI,Roboto,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:28px 14px">
  <table width="640" cellpadding="0" cellspacing="0" style="max-width:640px;background:#FFFCF7;border-radius:16px;padding:28px">
  <tr><td>
    <p style="margin:0;font-size:13px;color:#5E5145">${esc(new Date(r.runAt).toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'long', month: 'long', day: 'numeric' }))}</p>
    <h1 style="font-family:Georgia,serif;font-style:italic;font-weight:400;font-size:34px;line-height:1.1;margin:8px 0 0;color:#2A2019">${esc(r.headline.line1)}<br><span style="color:#6F6154">${esc(r.headline.line2)}</span></h1>
    <p style="margin:12px 0 0;font-size:13px;color:#5E5145">${r.totals.new7.toLocaleString('en-US')} new users this week across ${r.projects.length} projects. ${r.totals.active.toLocaleString('en-US')} active yesterday. $${r.totals.revenue30d.toFixed(2)} revenue in 30 days.</p>
    ${section('Today', ranked)}
    ${section('Also watching', rest)}
    ${section('Good', good)}
    ${r.recommendations.length ? `<h2 style="font-family:Georgia,serif;font-style:italic;font-weight:400;font-size:22px;margin:28px 0 4px;color:#2A2019">What I would do</h2>${r.recommendations.map((x) => `<p style="margin:12px 0 0;font-size:15px;font-weight:600;color:#2A2019">${esc(x.title)}</p><p style="margin:4px 0 0;font-size:14px;color:#5E5145;line-height:1.5">${esc(x.body)}</p>`).join('')}` : ''}
    ${r.weekly ? `<h2 style="font-family:Georgia,serif;font-style:italic;font-weight:400;font-size:22px;margin:28px 0 4px;color:#2A2019">${esc(r.weekly.title)}</h2><p style="margin:4px 0 0;font-size:14px;color:#5E5145;line-height:1.6">${esc(r.weekly.body)}</p>` : ''}
    <h2 style="font-family:Georgia,serif;font-style:italic;font-weight:400;font-size:22px;margin:28px 0 8px;color:#2A2019">Every project</h2>
    <table width="100%" cellpadding="0" cellspacing="0">${rows}</table>
    <p style="margin:28px 0 0"><a href="${esc(appUrl)}/app/today" style="display:inline-block;background:#2A2019;color:#FFFCF7;text-decoration:none;font-size:14px;font-weight:600;padding:10px 16px;border-radius:9px">Open HQ</a></p>
    <p style="margin:18px 0 0;font-size:12px;color:#6F6154">Written ${esc(new Date(r.runAt).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }))}. ${r.run.model ? `Model ${esc(r.run.model)}, cost $${r.run.cost.toFixed(3)}.` : 'No model used this run.'}</p>
  </td></tr></table></td></tr></table></body></html>`;
}

export async function sendHqEmail(r: HqReport, fallbackTo: string): Promise<boolean> {
  const to = process.env.PORTFOLIO_EMAIL_TO || fallbackTo;
  const from = process.env.PORTFOLIO_EMAIL_FROM || fallbackTo;
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://www.donkeyideas.com').replace(/\/$/, '');
  const subject = `${r.headline.line1}${r.items.find((i) => i.rank === 1) ? ` First: ${r.items.find((i) => i.rank === 1)!.title}` : ''}`.slice(0, 140);
  const html = renderHqEmail(r, appUrl);
  try {
    if (process.env.SENDGRID_API_KEY) {
      const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.SENDGRID_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ personalizations: [{ to: [{ email: to }] }], from: { email: from, name: 'Donkey Ideas HQ' }, subject, content: [{ type: 'text/html', value: html }] }),
      });
      return res.ok;
    }
    if (process.env.RESEND_API_KEY) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: `Donkey Ideas HQ <${from}>`, to: [to], subject, html }),
      });
      return res.ok;
    }
  } catch (e) {
    console.error('HQ email failed:', e);
  }
  return false;
}
