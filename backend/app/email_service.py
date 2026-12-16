"""
email_service.py — Outbound email, with a choosable sender.

The admin connects up to three accounts and picks which one sends the
application's transactional email (signup verification codes, password resets,
notifications, payout messages):

  * gmail1    — a Gmail account, via the official Gmail API + OAuth 2.0
  * gmail2    — a second, independent Gmail account (its own credentials)
  * sendpulse — the existing SendPulse REST sender

The chosen sender is used for every transactional email. Recipients are always
their registered address; only the "from" account changes.

Security notes:
  * OAuth refresh tokens and client secrets are stored server-side only
    (platform_settings, key 'email_config') and are never returned to the
    frontend. GET responses expose only connection status and the sender email.
  * Nothing here trusts a caller-supplied role or address; callers pass the
    intended recipient explicitly and the gate below decides whether to send.
"""
import os
import json
import base64
import logging
from datetime import datetime, date
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.mime.application import MIMEApplication

import requests


log = logging.getLogger(__name__)

CONFIG_KEY = 'email_config'
PROVIDERS = ('gmail1', 'gmail2', 'sendpulse')

# Brand colours for the shared email template. Kept here so every transactional
# email looks the same and a rebrand is a one-line change.
_BRAND = {
    'name': 'LearnAfrica',
    'primary': '#16a34a',
    'primary_dark': '#0b3d2a',
    'ink': '#111827',
    'body': '#374151',
    'muted': '#6b7280',
    'line': '#e5e7eb',
    'page': '#eef2f0',
    'card': '#ffffff',
}


def render_email(heading, body_html, *, preheader='', button_text=None,
                 button_url=None, code=None, footer_note=None):
    """Render a formal, modern, email-client-safe HTML email.

    Table-based with inline styles (Gmail/Outlook/Apple Mail strip <style> and
    flex/grid), a dark branded hero band, a clean white card, one strong
    call-to-action with a bulletproof VML button for Outlook, a copy-paste
    fallback link, an optional large one-time code box, and a tidy footer.
    Light/dark aware via color-scheme. The caller still supplies the plain-text
    body for the text/plain part.
    """
    b = _BRAND
    year = datetime.utcnow().year
    preheader_html = (
        f'<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;'
        f'mso-hide:all;font-size:1px;line-height:1px;">{preheader}</div>' if preheader else ''
    )

    inner = f'''
              <h1 class="la-h1" style="margin:0 0 14px;font-size:23px;line-height:1.3;color:{b['ink']};font-weight:700;letter-spacing:-0.3px;">{heading}</h1>
              <div class="la-body" style="font-size:15px;line-height:1.7;color:{b['body']};">{body_html}</div>'''

    if code:
        inner += f'''
              <div style="margin:26px 0;text-align:center;">
                <div style="display:inline-block;padding:16px 28px;border-radius:14px;background:{b['page']};border:1px solid {b['line']};font-size:34px;font-weight:800;letter-spacing:12px;color:{b['ink']};font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;">{code}</div>
              </div>'''

    if button_text and button_url:
        inner += f'''
              <!--[if mso]>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:28px auto 10px;"><tr><td>
              <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="{button_url}" style="height:50px;v-text-anchor:middle;width:260px;" arcsize="22%" strokecolor="{b['primary']}" fillcolor="{b['primary']}">
                <w:anchorlock/>
                <center style="color:#ffffff;font-family:Arial,sans-serif;font-size:15px;font-weight:bold;">{button_text}</center>
              </v:roundrect>
              </td></tr></table>
              <![endif]-->
              <!--[if !mso]><!-- -->
              <div style="margin:28px 0 10px;text-align:center;">
                <a href="{button_url}" style="display:inline-block;padding:15px 34px;border-radius:11px;background:{b['primary']};color:#ffffff;font-size:15px;font-weight:700;text-decoration:none;letter-spacing:0.2px;">{button_text}</a>
              </div>
              <!--<![endif]-->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="la-box" style="margin:20px 0 0;border:1px solid {b['line']};border-radius:10px;background:{b['page']};">
                <tr><td style="padding:12px 14px;">
                  <p class="la-muted" style="margin:0 0 4px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;color:{b['muted']};">Or paste this link into your browser</p>
                  <p style="margin:0;font-size:12px;line-height:1.6;word-break:break-all;"><a href="{button_url}" style="color:{b['primary']};text-decoration:none;">{button_url}</a></p>
                </td></tr>
              </table>'''

    if footer_note:
        inner += f'''
              <p class="la-muted" style="margin:24px 0 0;padding-top:18px;border-top:1px solid {b['line']};font-size:12px;line-height:1.65;color:{b['muted']};">{footer_note}</p>'''

    return f'''<!DOCTYPE html>
<html lang="en" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>{heading}</title>
<!--[if mso]>
<style>table,td,div,h1,p,a{{font-family:Arial,Helvetica,sans-serif !important;}}</style>
<![endif]-->
<style>
  :root {{ color-scheme: light dark; }}
  @media (prefers-color-scheme: dark) {{
    .la-card {{ background:#111827 !important; border-color:#1f2937 !important; }}
    .la-h1 {{ color:#f9fafb !important; }}
    .la-body {{ color:#d1d5db !important; }}
    .la-muted {{ color:#9ca3af !important; }}
    .la-box {{ background:#0b1220 !important; border-color:#1f2937 !important; }}
  }}
</style>
</head>
<body style="margin:0;padding:0;background:{b['page']};-webkit-text-size-adjust:100%;">
{preheader_html}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{b['page']};padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;border-radius:18px;overflow:hidden;border:1px solid {b['line']};box-shadow:0 12px 34px -18px rgba(17,24,39,0.28);">
        <tr>
          <td style="background:{b['primary_dark']};background-image:linear-gradient(135deg,{b['primary_dark']} 0%,{b['primary']} 100%);padding:24px 30px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
              <td style="font-size:18px;font-weight:800;color:#ffffff;letter-spacing:-0.2px;font-family:Arial,Helvetica,sans-serif;">
                <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#ffffff;opacity:0.9;vertical-align:middle;margin-right:9px;"></span>{b['name']}
              </td>
              <td align="right" style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:1.4px;color:rgba(255,255,255,0.72);font-family:Arial,Helvetica,sans-serif;">Account security</td>
            </tr></table>
          </td>
        </tr>
        <tr>
          <td class="la-card" style="background:{b['card']};padding:34px 30px 30px;">{inner}
          </td>
        </tr>
      </table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
        <tr><td style="padding:18px 6px 0;text-align:center;">
          <p class="la-muted" style="margin:0;font-size:11px;line-height:1.7;color:{b['muted']};font-family:Arial,Helvetica,sans-serif;">
            This is an automated message from {b['name']}. Please do not reply.<br>
            &copy; {year} {b['name']}. All rights reserved.
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>'''



def render_password_reset_email(*, link, expiry, support_email):
    """Render a compact, dedicated password-reset email.

    Kept separate from render_email so registration OTP and other transactional
    messages retain their existing appearance and markup.
    """
    from html import escape as _escape

    safe_link = _escape(str(link or ''), quote=True)
    safe_expiry = _escape(str(expiry or '1 hour'))
    safe_support = _escape(str(support_email or 'support@learnafrica.com'))
    year = datetime.utcnow().year
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<title>Reset your LearnAfrica password</title>
</head>
<body style="margin:0;padding:0;background:#f4f6f5;-webkit-text-size-adjust:100%;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px;mso-hide:all;">
    Choose a new password for your LearnAfrica account.
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f6f5;padding:28px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
        style="max-width:480px;background:#ffffff;border:1px solid #e5e9e7;border-radius:12px;">
        <tr><td style="padding:25px 28px 8px;font-family:Arial,Helvetica,sans-serif;">
          <p style="margin:0;color:#168447;font-size:16px;line-height:1.4;font-weight:700;">LearnAfrica</p>
        </td></tr>
        <tr><td style="padding:12px 28px 26px;font-family:Arial,Helvetica,sans-serif;color:#25312b;">
          <h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;font-weight:700;color:#17221c;">Reset your password</h1>
          <p style="margin:0 0 12px;font-size:14px;line-height:1.7;color:#46534c;">
            We received a request to reset the password for your LearnAfrica account.
          </p>
          <p style="margin:0;font-size:14px;line-height:1.7;color:#46534c;">
            Select the button below to choose a new password. If you did not make this request, you can ignore this email.
          </p>
          <div style="padding:22px 0 18px;text-align:left;">
            <a href="{safe_link}" style="display:inline-block;padding:12px 22px;border-radius:7px;background:#168447;color:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.2;font-weight:700;text-decoration:none;">
              Reset my password
            </a>
          </div>
          <p style="margin:0 0 7px;font-size:12px;line-height:1.6;color:#647168;">
            This link expires in {safe_expiry} and can be used once.
          </p>
          <p style="margin:0;font-size:12px;line-height:1.6;color:#647168;">
            If the button does not work, copy and paste this address into your browser:
          </p>
          <p style="margin:7px 0 0;font-size:12px;line-height:1.6;overflow-wrap:anywhere;word-break:break-word;">
            <a href="{safe_link}" style="color:#168447;text-decoration:underline;">{safe_link}</a>
          </p>
          <p style="margin:20px 0 0;font-size:12px;line-height:1.6;color:#647168;">
            Need help? Contact <a href="mailto:{safe_support}" style="color:#168447;text-decoration:underline;">{safe_support}</a>.
          </p>
        </td></tr>
      </table>
      <p style="margin:15px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.6;color:#87918b;text-align:center;">
        Automated message from LearnAfrica. Please do not reply.<br>
        &copy; {year} LearnAfrica.
      </p>
    </td></tr>
  </table>
</body>
</html>'''

def _empty_account():
    return {
        'client_id': '',
        'client_secret': '',
        'refresh_token': '',
        'sender_email': '',
        'sender_name': 'LearnAfrica',
        'connected': False,
        'connected_at': None,
        'last_error': None,
        'active': False,
    }


def default_config():
    return {
        'enabled': False,          # master switch is OFF until the admin turns it on
        'course_email': True,      # separate switch: course-related email
        'selected': 'sendpulse',
        'gmail1': _empty_account(),
        'gmail2': _empty_account(),
        'sendpulse': {
            'client_id': '',
            'client_secret': '',
            'sender_email': '',
            'sender_name': 'LearnAfrica',
            'connected': False,
            'last_error': None,
            'active': False,
        },
    }


def load_email_config(db):
    """Read the email config, filling in defaults for anything missing.

    Env-based SendPulse credentials are used as a starting point so an existing
    deployment keeps working after the upgrade without re-entering them.
    """
    cfg = default_config()
    stored = {}
    try:
        row = db.execute('SELECT value FROM platform_settings WHERE key=?', (CONFIG_KEY,)).fetchone()
        if row and row['value']:
            data = row['value']
            stored = json.loads(data) if isinstance(data, str) else data
            if not isinstance(stored, dict):
                stored = {}
    except Exception:
        stored = {}

    if 'enabled' in stored:
        cfg['enabled'] = bool(stored['enabled'])
    elif stored:
        # A saved config that predates the flag: keep email working as before.
        cfg['enabled'] = True
    if 'course_email' in stored:
        cfg['course_email'] = bool(stored['course_email'])
    if stored.get('selected') in PROVIDERS:
        cfg['selected'] = stored['selected']
    for slot in ('gmail1', 'gmail2'):
        acct = stored.get(slot) or {}
        if isinstance(acct, dict):
            for k in _empty_account().keys():
                if k in acct:
                    cfg[slot][k] = acct[k]
    sp = stored.get('sendpulse') or {}
    if isinstance(sp, dict):
        for k in cfg['sendpulse'].keys():
            if k in sp:
                cfg['sendpulse'][k] = sp[k]

    # Bridge existing env credentials so nothing breaks on upgrade.
    if not cfg['sendpulse']['client_id']:
        cfg['sendpulse']['client_id'] = os.environ.get('SENDPULSE_CLIENT_ID', '').strip()
    if not cfg['sendpulse']['client_secret']:
        cfg['sendpulse']['client_secret'] = os.environ.get('SENDPULSE_CLIENT_SECRET', '').strip()
    if not cfg['sendpulse']['sender_email']:
        cfg['sendpulse']['sender_email'] = os.environ.get('SENDPULSE_SENDER_EMAIL', '').strip()
    if not cfg['sendpulse']['sender_name']:
        cfg['sendpulse']['sender_name'] = os.environ.get('SENDPULSE_SENDER_NAME', 'LearnAfrica').strip() or 'LearnAfrica'
    cfg['sendpulse']['connected'] = bool(
        cfg['sendpulse']['client_id'] and cfg['sendpulse']['client_secret'] and cfg['sendpulse']['sender_email'])
    # Accounts connected before per-provider activation existed keep sending:
    # treat a connected account with no explicit 'active' flag as active.
    for slot in PROVIDERS:
        stored_acct = stored.get(slot) if isinstance(stored.get(slot), dict) else {}
        if 'active' not in stored_acct and cfg[slot].get('connected'):
            cfg[slot]['active'] = True
    return cfg


def save_email_config(db, cfg, updated_by=None, use_postgres=False):
    payload = json.dumps(cfg)
    existing = db.execute('SELECT key FROM platform_settings WHERE key=?', (CONFIG_KEY,)).fetchone()
    if existing:
        db.execute('UPDATE platform_settings SET value=?, updated_at=CURRENT_TIMESTAMP, updated_by=? WHERE key=?',
                   (payload, updated_by, CONFIG_KEY))
    else:
        db.execute('INSERT INTO platform_settings (key, value, updated_by) VALUES (?,?,?)',
                   (CONFIG_KEY, payload, updated_by))
    db.commit()


def public_config(cfg):
    """A safe view for the frontend — no secrets leave the server."""
    def _acct(a):
        return {
            'connected': bool(a.get('connected')),
            'active': bool(a.get('active')),
            'sender_email': a.get('sender_email') or '',
            'sender_name': a.get('sender_name') or '',
            'last_error': a.get('last_error'),
            'has_credentials': bool(a.get('refresh_token')),
        }
    sp = cfg['sendpulse']
    return {
        'enabled': bool(cfg['enabled']),
        'course_email': bool(cfg.get('course_email', True)),
        'selected': cfg['selected'],
        'gmail1': _acct(cfg['gmail1']),
        'gmail2': _acct(cfg['gmail2']),
        'sendpulse': {
            'connected': bool(sp.get('connected')),
            'active': bool(sp.get('active')),
            'sender_email': sp.get('sender_email') or '',
            'sender_name': sp.get('sender_name') or '',
            'last_error': sp.get('last_error'),
            'has_credentials': bool(sp.get('client_id') and sp.get('client_secret')),
        },
    }


# ── Senders ───────────────────────────────────────────────────────────────────
def gmail_access_token(account):
    """Exchange a stored refresh token for a short-lived access token.

    Returns (access_token, error_message). Uses Google's official token
    endpoint; the refresh token itself is long-lived and stays server-side.
    """
    cid = (account.get('client_id') or '').strip()
    secret = (account.get('client_secret') or '').strip()
    refresh = (account.get('refresh_token') or '').strip()
    if not cid:      return None, 'Gmail client ID not set'
    if not secret:   return None, 'Gmail client secret not set'
    if not refresh:  return None, 'Gmail refresh token not set'
    try:
        r = requests.post('https://oauth2.googleapis.com/token', data={
            'client_id': cid,
            'client_secret': secret,
            'refresh_token': refresh,
            'grant_type': 'refresh_token',
        }, timeout=15)
        if r.status_code != 200:
            return None, f'Google token refresh failed: {r.status_code} {r.text[:200]}'
        tok = (r.json() or {}).get('access_token')
        if not tok:
            return None, 'Google returned no access token'
        return tok, None
    except Exception as ex:
        return None, f'Google token request failed: {ex}'


def verify_gmail_account(account):
    """Check the credentials work and return the account's own address.

    Returns (email, error_message). The address is read from the Gmail profile
    so we do not have to trust a value typed into a form.
    """
    token, err = gmail_access_token(account)
    if err:
        return None, err
    try:
        r = requests.get('https://gmail.googleapis.com/gmail/v1/users/me/profile',
                         headers={'Authorization': f'Bearer {token}'}, timeout=15)
        if r.status_code != 200:
            return None, f'Gmail profile check failed: {r.status_code} {r.text[:200]}'
        addr = (r.json() or {}).get('emailAddress')
        if not addr:
            return None, 'Gmail returned no email address'
        return addr, None
    except Exception as ex:
        return None, f'Gmail profile request failed: {ex}'


def send_via_gmail(account, to_email, to_name, subject, html_body, text_body, attachments=None):
    """Send one email through the official Gmail API. Returns (ok, error)."""
    token, err = gmail_access_token(account)
    if err:
        return False, err
    sender = (account.get('sender_email') or '').strip()
    sender_name = (account.get('sender_name') or 'LearnAfrica').strip()
    if not sender:
        return False, 'Gmail sender address not set'

    msg = MIMEMultipart('mixed')
    msg['To'] = f'{to_name} <{to_email}>' if to_name else to_email
    msg['From'] = f'{sender_name} <{sender}>'
    msg['Subject'] = subject
    alternative = MIMEMultipart('alternative')
    alternative.attach(MIMEText(text_body or '', 'plain'))
    if html_body:
        alternative.attach(MIMEText(html_body, 'html'))
    msg.attach(alternative)
    for item in (attachments or []):
        filename = str(item.get('filename') or 'attachment.pdf')[:120]
        payload = item.get('content') or b''
        if isinstance(payload, str): payload = base64.b64decode(payload)
        if len(payload) > 8 * 1024 * 1024: return False, 'Email attachment exceeds the 8 MB limit'
        part = MIMEApplication(payload, _subtype='pdf')
        part.add_header('Content-Disposition', 'attachment', filename=filename)
        msg.attach(part)
    raw = base64.urlsafe_b64encode(msg.as_bytes()).decode('ascii')

    try:
        r = requests.post('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
                          headers={'Authorization': f'Bearer {token}'},
                          json={'raw': raw}, timeout=20)
        if r.status_code in (200, 202):
            return True, None
        # 429 = per-user rate limit; 403 = quota / not authorised.
        if r.status_code == 429:
            return False, 'Gmail daily sending limit reached. Try again later.'
        return False, f'Gmail send failed: {r.status_code} {r.text[:200]}'
    except Exception as ex:
        return False, f'Gmail send exception: {ex}'


def send_via_sendpulse(sp, to_email, to_name, subject, html_body, text_body, attachments=None):
    """Send one email via SendPulse's REST API. Returns (ok, error)."""
    client_id = (sp.get('client_id') or '').strip()
    client_secret = (sp.get('client_secret') or '').strip()
    sender_email = (sp.get('sender_email') or '').strip()
    sender_name = (sp.get('sender_name') or 'LearnAfrica').strip()
    if not client_id:     return False, 'SendPulse client ID not set'
    if not client_secret: return False, 'SendPulse client secret not set'
    if not sender_email:  return False, 'SendPulse sender email not set'
    try:
        t = requests.post('https://api.sendpulse.com/oauth/access_token',
                          json={'grant_type': 'client_credentials',
                                'client_id': client_id,
                                'client_secret': client_secret}, timeout=15)
        if t.status_code != 200:
            return False, f'SendPulse auth failed: {t.status_code} {t.text[:200]}'
        token = (t.json() or {}).get('access_token')
        if not token:
            return False, 'SendPulse returned no access_token'
        html_b64 = base64.b64encode((html_body or '').encode('utf-8')).decode('ascii')
        binary_attachments = {}
        for item in (attachments or []):
            filename = str(item.get('filename') or 'attachment.pdf')[:120]
            content = item.get('content') or b''
            if isinstance(content, str): content = base64.b64decode(content)
            if len(content) > 8 * 1024 * 1024: return False, 'Email attachment exceeds the 8 MB limit'
            binary_attachments[filename] = base64.b64encode(content).decode('ascii')
        payload = {'email': {
            'subject': subject,
            'html': html_b64,
            'text': text_body or '',
            'from': {'name': sender_name, 'email': sender_email},
            'to': [{'name': to_name or to_email, 'email': to_email}],
            **({'attachments_binary': binary_attachments} if binary_attachments else {}),
        }}
        s = requests.post('https://api.sendpulse.com/smtp/emails', json=payload,
                          headers={'Authorization': f'Bearer {token}'}, timeout=20)
        if s.status_code in (200, 201):
            return True, None
        return False, f'SendPulse send failed: {s.status_code} {s.text[:200]}'
    except Exception as ex:
        return False, f'SendPulse request exception: {ex}'


# When a send fails, should we try the next sender? We only retry failures that
# cannot have delivered the message (a refused token, a connection that never
# completed, a rate limit / quota rejection). Any failure that might mean the
# message was already accepted is terminal, so the same email is never sent
# twice. Together these keep failover safe.
_RETRYABLE_MARKERS = (
    'token', 'not set', 'not configured', 'not connected', 'exception',
    'timed out', 'timeout', 'connection', 'rate limit', 'daily sending limit',
    'quota', '429', '401', '403',
)
_TERMINAL_MARKERS = (
    'invalid', 'recipient', 'rejected',
    'mailbox', 'no such user', 'blocked',
)
# Failures that look terminal (they contain 'invalid') but are actually safe to
# fail over: a revoked/expired Google refresh token means the message was never
# handed to Google. Checked before _TERMINAL_MARKERS so the broad 'invalid'
# rule cannot swallow it.
_RETRYABLE_OVERRIDES = ('invalid_grant',)


def _retryable(err):
    low = (err or '').lower()
    if not low:
        return True  # unknown failure — assume transient
    if any(m in low for m in _RETRYABLE_OVERRIDES):
        return True
    if any(m in low for m in _TERMINAL_MARKERS):
        return False
    return any(m in low for m in _RETRYABLE_MARKERS)


def _dispatch(cfg, provider, to_email, to_name, subject, html_body, text_body, attachments=None):
    if provider == 'sendpulse':
        acct = cfg['sendpulse']
        if not acct.get('connected') and not (acct.get('client_id') and acct.get('client_secret') and acct.get('sender_email')):
            return False, 'SendPulse is not configured'
        return send_via_sendpulse(acct, to_email, to_name, subject, html_body, text_body, attachments)
    acct = cfg.get(provider) or {}
    if not acct.get('connected'):
        return False, f'{provider} is not connected'
    return send_via_gmail(acct, to_email, to_name, subject, html_body, text_body, attachments)


def _failover_order(cfg, chosen):
    """The senders to try, in order.

    The admin picks the primary and secondary Gmail slots (and may switch them
    at any time from the dashboard); SendPulse is always the final fallback.
    A test-send for one slot (`provider=`) targets only that slot.
    """
    if chosen == 'gmail2':
        return ['gmail2', 'gmail1', 'sendpulse']
    if chosen == 'sendpulse':
        return ['sendpulse', 'gmail1', 'gmail2']
    return ['gmail1', 'gmail2', 'sendpulse']


def _record_error(db, cfg, provider, use_postgres, err):
    """Persist the last failure per sender so the admin card can show it."""
    try:
        if provider in ('gmail1', 'gmail2'):
            cfg[provider]['last_error'] = err
        else:
            cfg['sendpulse']['last_error'] = err
        save_email_config(db, cfg, None, use_postgres)
    except Exception as ex:  # never let bookkeeping break the send path
        log.warning(f'could not record sender error: {ex}')


def _configured(cfg, slot):
    """True if this sender has everything it needs to send.

    Lets the failover chain skip a sender the admin never set up - for example a
    single Gmail account with SendPulse as the fallback - instead of reporting it
    as a failure on every send.
    """
    if slot == 'sendpulse':
        sp = cfg.get('sendpulse') or {}
        ok = bool(sp.get('connected') or (
            sp.get('client_id') and sp.get('client_secret') and sp.get('sender_email')))
        return bool(ok and sp.get('active'))
    acct = cfg.get(slot) or {}
    return bool(acct.get('connected') and acct.get('refresh_token') and acct.get('active'))


# ── Usage tracking ────────────────────────────────────────────────────────────
# One row per provider in `email_usage`. Counters are bumped only after a send
# is confirmed. Where a provider reports a real quota we store it; otherwise the
# numbers are application estimates and are labelled as such in the UI.

DEFAULT_LIMITS = {'gmail1': 100, 'gmail2': 100, 'sendpulse': 12000}
ALERT_THRESHOLDS = ((100, 'reached'), (80, 'approaching'))


def _today_key():
    return date.today().isoformat()


def _ensure_usage_row(db, provider, use_postgres=False):
    try:
        row = db.execute('SELECT * FROM email_usage WHERE provider=?', (provider,)).fetchone()
        if row:
            return row
    except Exception:
        return None
    try:
        limit = int(DEFAULT_LIMITS.get(provider, 0))
        ph = '%s' if use_postgres else '?'
        db.execute(
            'INSERT INTO email_usage (provider, sent_total, sent_today, day_key, '
            'configured_limit, limit_source) VALUES (' + ','.join([ph]*6) + ')',
            (provider, 0, 0, _today_key(), limit, 'estimate'))
        db.commit()
    except Exception as e:
        log.warning(f'email_usage seed failed for {provider}: {e}')
    try:
        return db.execute('SELECT * FROM email_usage WHERE provider=?', (provider,)).fetchone()
    except Exception:
        return None


def record_success(db, provider, use_postgres=False):
    """Bump the success counter for a provider. Called only after a confirmed
    send. Returns nothing; failures here must never break email delivery."""
    try:
        _ensure_usage_row(db, provider, use_postgres)
        ph = '%s' if use_postgres else '?'
        row = db.execute('SELECT sent_today, day_key FROM email_usage WHERE provider=?',
                         (provider,)).fetchone()
        today = _today_key()
        sent_today = int(row['sent_today'] or 0) if row else 0
        if row and (row['day_key'] or '') != today:
            sent_today = 0
        db.execute(
            'UPDATE email_usage SET sent_total=sent_total+1, sent_today=' + ph +
            ', day_key=' + ph + ', last_sent_at=' + ph + ', last_error=NULL, '
            'updated_at=' + ph + ' WHERE provider=' + ph,
            (sent_today + 1, today, datetime.utcnow(), datetime.utcnow(), provider))
        db.commit()
    except Exception as e:
        log.warning(f'email_usage record_success failed for {provider}: {e}')


def record_failure(db, provider, err, use_postgres=False):
    """Remember the last error for a provider so the dashboard can flag it.
    Does NOT touch the success counters."""
    try:
        _ensure_usage_row(db, provider, use_postgres)
        ph = '%s' if use_postgres else '?'
        db.execute('UPDATE email_usage SET last_error=' + ph + ', updated_at=' + ph +
                   ' WHERE provider=' + ph,
                   ((err or '')[:300], datetime.utcnow(), provider))
        db.commit()
    except Exception as e:
        log.warning(f'email_usage record_failure failed for {provider}: {e}')


def clear_provider_error(db, provider, use_postgres=False):
    """Forget a provider's stored error. Used when the admin reconnects the
    account, so a stale 'invalid_grant' cannot linger in the usage panel after
    the problem has been fixed."""
    try:
        _ensure_usage_row(db, provider, use_postgres)
        ph = '%s' if use_postgres else '?'
        db.execute('UPDATE email_usage SET last_error=NULL, updated_at=' + ph +
                   ' WHERE provider=' + ph, (datetime.utcnow(), provider))
        db.commit()
    except Exception as e:
        log.warning(f'email_usage clear_provider_error failed for {provider}: {e}')


def set_configured_limit(db, provider, limit, source='estimate', use_postgres=False):
    try:
        _ensure_usage_row(db, provider, use_postgres)
        ph = '%s' if use_postgres else '?'
        db.execute('UPDATE email_usage SET configured_limit=' + ph + ', limit_source=' + ph +
                   ', updated_at=' + ph + ' WHERE provider=' + ph,
                   (int(limit or 0), source, datetime.utcnow(), provider))
        db.commit()
    except Exception as e:
        log.warning(f'email_usage set_configured_limit failed: {e}')


def refresh_provider_quota(db, cfg, provider, use_postgres=False):
    """Try to read a provider's REAL quota. Only SendPulse exposes one that we
    can trust; Gmail's daily limit is not in the API, so it stays an estimate.
    Best-effort: never raises."""
    if provider != 'sendpulse':
        return None
    try:
        sp = cfg.get('sendpulse') or {}
        cid, csec = (sp.get('client_id') or '').strip(), (sp.get('client_secret') or '').strip()
        if not cid or not csec:
            return None
        t = requests.post('https://api.sendpulse.com/oauth/access_token',
                          json={'grant_type': 'client_credentials',
                                'client_id': cid, 'client_secret': csec}, timeout=10)
        if t.status_code != 200:
            return None
        token = (t.json() or {}).get('access_token')
        if not token:
            return None
        r = requests.get('https://api.sendpulse.com/smtp/limits',
                         headers={'Authorization': f'Bearer {token}'}, timeout=10)
        if r.status_code != 200:
            return None
        data = r.json() or {}
        # SendPulse returns a per-address list; fall back to the first entry.
        item = data[0] if isinstance(data, list) and data else data
        quota = item.get('max_emails_per_day') or item.get('limit')
        if quota is None:
            return None
        quota = int(quota)
        _ensure_usage_row(db, provider, use_postgres)
        ph = '%s' if use_postgres else '?'
        db.execute('UPDATE email_usage SET reported_quota=' + ph + ', limit_source=' + ph +
                   ', reported_at=' + ph + ', configured_limit=' + ph + ' WHERE provider=' + ph,
                   (quota, 'provider', datetime.utcnow(), quota, provider))
        db.commit()
        return quota
    except Exception as e:
        log.info(f'SendPulse quota lookup skipped: {e}')
        return None


def usage_for(db, cfg=None, use_postgres=False, refresh=True):
    """Build the admin usage view for every provider."""
    out = []
    if cfg is None:
        cfg = load_email_config(db)
    for slot in PROVIDERS:
        if refresh:
            try:
                refresh_provider_quota(db, cfg, slot, use_postgres)
            except Exception:
                pass
        row = _ensure_usage_row(db, slot, use_postgres)
        row = dict(row) if row else {}
        acct = cfg.get(slot) or {}
        sent_today = int(row.get('sent_today') or 0)
        if (row.get('day_key') or '') != _today_key():
            sent_today = 0
        sent_total = int(row.get('sent_total') or 0)
        limit = int(row.get('configured_limit') or DEFAULT_LIMITS.get(slot, 0) or 0)
        source = row.get('limit_source') or 'estimate'
        remaining = max(limit - sent_today, 0) if limit else None
        pct = round((sent_today / limit) * 100, 1) if limit else None
        if limit and sent_today >= limit:
            status = 'exhausted'
        elif pct is not None and pct >= 80:
            status = 'approaching'
        else:
            status = 'ok'
        out.append({
            'provider': slot,
            'name': {'gmail1': 'Gmail account 1', 'gmail2': 'Gmail account 2',
                     'sendpulse': 'SendPulse'}[slot],
            'active': bool(acct.get('active')),
            'connected': bool(acct.get('connected')),
            'sender_email': acct.get('sender_email') or '',
            'sent_total': sent_total,
            'sent_today': sent_today,
            'limit': limit,
            'remaining': remaining,
            'percent': pct,
            'limit_source': source,
            'is_estimate': source != 'provider',
            'status': status,
            'last_error': row.get('last_error') or acct.get('last_error'),
            'last_sent_at': row.get('last_sent_at'),
        })
    return out


# ── Usage alerts ──────────────────────────────────────────────────────────────
# email_service has no database-notification code of its own; main.py registers
# a hook at startup. This keeps the two modules decoupled (no circular import)
# and means every send path is covered, wherever it is called from.
_ALERT_HOOK = None


def set_alert_hook(fn):
    global _ALERT_HOOK
    _ALERT_HOOK = fn


def _level_for(row):
    """Which alert (if any) the current usage warrants. Ordered most severe
    first so a provider that jumps straight to exhausted still reports once."""
    try:
        sent = int(row.get('sent_today') or 0)
        limit = int(row.get('configured_limit') or 0)
        err = (row.get('last_error') or '')
    except Exception:
        return None
    if err:
        return 'error'
    if limit and sent >= limit:
        return 'exhausted'
    if limit and sent >= int(limit * 0.8):
        return 'approaching'
    return None


def evaluate_alerts(db, provider, use_postgres=False):
    """Fire an admin alert when a provider crosses into a new alert level.
    Stored in email_usage.last_alert_level so the same level is not repeated
    unless the status actually changes (e.g. approaching -> exhausted -> ok)."""
    if not _ALERT_HOOK:
        return
    try:
        row = db.execute('SELECT * FROM email_usage WHERE provider=?', (provider,)).fetchone()
        row = dict(row) if row else {}
        level = _level_for(row)
        last = row.get('last_alert_level')
        if level == last:
            return
        ph = '%s' if use_postgres else '?'
        db.execute('UPDATE email_usage SET last_alert_level=' + ph + ' WHERE provider=' + ph,
                   (level, provider))
        db.commit()
        if level is None:
            return  # recovered; clear silently
        sent = int(row.get('sent_today') or 0)
        limit = int(row.get('configured_limit') or 0)
        estimate = (row.get('limit_source') or 'estimate') != 'provider'
        name = {'gmail1': 'Gmail account 1', 'gmail2': 'Gmail account 2',
                'sendpulse': 'SendPulse'}.get(provider, provider)
        qualifier = ' (estimate)' if estimate else ''
        if level == 'error':
            title = f'{name} email error'
            msg = (f'{name} reported a sending error: {(row.get("last_error") or "")[:160]}. '
                   'Check the account in Admin Panel -> Email Settings.')
        elif level == 'exhausted':
            title = f'{name} has reached its sending limit'
            msg = (f'{name} has sent {sent} of {limit} emails{qualifier} and cannot send '
                   'more today. Switch to another provider or raise the limit.')
        else:
            title = f'{name} is approaching its sending limit'
            msg = (f'{name} has sent {sent} of {limit} emails{qualifier} '
                   f'({round((sent/limit)*100) if limit else 0}% used). Consider switching '
                   'providers soon.')
        _ALERT_HOOK(db, provider, title, msg, f'email_usage_{provider}_{level}')
    except Exception as e:
        log.warning(f'evaluate_alerts failed for {provider}: {e}')


def _configured_for_activation(cfg, slot):
    """Whether a slot has credentials, regardless of its active flag. Used when
    the admin switches a provider on, so activation can be validated before the
    active flag is set."""
    if slot == 'sendpulse':
        sp = cfg.get('sendpulse') or {}
        return bool(sp.get('connected') or (
            sp.get('client_id') and sp.get('client_secret') and sp.get('sender_email')))
    acct = cfg.get(slot) or {}
    return bool(acct.get('connected') and acct.get('refresh_token'))


def send_email(db, to_email, to_name, subject, html_body, text_body,
               provider=None, use_postgres=False, attachments=None):
    """Send a transactional email, with automatic failover.

    Order: primary Gmail -> secondary Gmail -> SendPulse. If the admin changed
    which Gmail slot is primary, the order follows the selection; SendPulse is
    always last. `provider=` (used by the admin "Send test" button) restricts
    the attempt to that one sender so the admin can test a slot in isolation.

    Returns (ok, error). Honours the Email System ON/OFF switch. Every failure
    is retried only when it cannot have delivered the message, so an email is
    never sent twice.
    """
    cfg = load_email_config(db)
    if not cfg.get('enabled'):
        return False, 'Email sending is turned off in the admin settings'
    chosen = provider if provider in PROVIDERS else (cfg.get('selected') or 'sendpulse')
    order = [chosen] if provider in PROVIDERS else _failover_order(cfg, chosen)

    errors = []
    skipped = []
    for slot in order:
        # Skip senders the admin never set up (a targeted test still tries its
        # one slot so the admin gets a clear "not connected" message).
        if provider is None and not _configured(cfg, slot):
            skipped.append(slot)
            continue
        ok, err = _dispatch(cfg, slot, to_email, to_name, subject, html_body, text_body, attachments)
        if ok:
            # Count only confirmed deliveries; a failed attempt never counts.
            record_success(db, slot, use_postgres)
            evaluate_alerts(db, slot, use_postgres)
            # Clear any stale error so the dashboard shows the sender healthy —
            # including after a targeted test send, which proves the slot works.
            if slot in ('gmail1', 'gmail2'):
                cfg[slot]['last_error'] = None
            else:
                cfg['sendpulse']['last_error'] = None
            try:
                save_email_config(db, cfg, None, use_postgres)
            except Exception:
                pass
            if errors:
                log.info(f'email delivered via {slot} after fallback: {errors}')
            return True, None
        errors.append(f'{slot}: {err}')
        if provider is not None:
            # A targeted test must not silently fall through to another sender.
            break
        if not _retryable(err):
            # The provider may already have accepted the message — stop rather
            # than risk sending a duplicate through the next sender.
            record_failure(db, slot, err, use_postgres)
            evaluate_alerts(db, slot, use_postgres)
            break
        record_failure(db, slot, err, use_postgres)
        evaluate_alerts(db, slot, use_postgres)
        _record_error(db, cfg, slot, use_postgres, err)

    if errors:
        return False, '; '.join(errors)
    if skipped:
        return False, 'No email sender is configured (checked: ' + ', '.join(order) + ')'
    return False, 'No email sender is configured'
