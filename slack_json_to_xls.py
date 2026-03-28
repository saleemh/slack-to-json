
#!/usr/bin/env python3
"""
Convert Slack DM/export JSON into a tabular Excel file.

Usage (bash/zsh):
  python slack_json_to_excel.py input.json output.xlsx

Requirements:
  - Python 3.8+
  - pandas
  - openpyxl

The script is resilient to common Slack export variants:
  * Array of message objects
  * Single object with a key containing messages (e.g., "messages", "history_msgs")
  * Newline-delimited JSON (each line a message)

Columns produced (when available):
  - datetime_iso: human-readable UTC time
  - datetime_local: local time derived from system timezone
  - ts: Slack timestamp (float-like string)
  - user_id, username, team
  - type, subtype, client_msg_id
  - text (plain), text_plain (blocks collapsed),
  - edited_ts
  - reactions (name:count;users)
  - files (name|mimetype|permalink_public)
  - attachments (title|original_url)
  - permalink
  - thread_ts, reply_count, reply_users
"""

import sys
import json
import os
import re
from datetime import datetime, timezone
from typing import Any, Dict, List
import pandas as pd


def load_json_flex(path: str) -> List[Dict[str, Any]]:
    """Load JSON from path and return a list of message dicts.
    Handles arrays, objects with message lists, and NDJSON.
    """
    with open(path, 'r', encoding='utf-8') as f:
        raw = f.read()
    raw_stripped = raw.strip()

    # Try normal JSON first
    try:
        data = json.loads(raw_stripped)
    except json.JSONDecodeError:
        # Try to coerce to NDJSON list
        msgs = []
        for line in raw.splitlines():
            line = line.strip()
            if not line:
                continue
            try:
                obj = json.loads(line)
                msgs.append(obj)
            except json.JSONDecodeError:
                # Skip non-JSON lines
                continue
        if msgs:
            return msgs
        # As a last resort, attempt to extract JSON-like blocks using a naive regex
        # This helps when file is a mixed log and JSON objects.
        objs = []
        for m in re.finditer(r"\{[^\{\}]*\}", raw_stripped):
            chunk = m.group(0)
            try:
                objs.append(json.loads(chunk))
            except Exception:
                pass
        if objs:
            return objs
        raise

    # If we have dict, try to locate messages list
    if isinstance(data, dict):
        for key in ("messages", "history_msgs", "items", "events"):
            if key in data and isinstance(data[key], list):
                return data[key]
        # Some dumps concatenate dicts; flatten values that look like messages
        candidates = []
        for v in data.values():
            if isinstance(v, list) and v and isinstance(v[0], dict) and ("ts" in v[0] or "text" in v[0]):
                candidates.extend(v)
        if candidates:
            return candidates
        # If dict itself looks like a single message, wrap it
        if "ts" in data or "text" in data:
            return [data]
        return []

    # If it's already a list, return as-is
    if isinstance(data, list):
        return data

    return []


def collapse_blocks_text(blocks: Any) -> str:
    """Best-effort extraction of human-readable text from Slack rich text blocks."""
    if not blocks:
        return ""
    out = []
    def walk(x):
        if isinstance(x, dict):
            t = x.get('type')
            if t in ('text', 'link'):
                txt = x.get('text') or x.get('url') or ''
                out.append(str(txt))
            for k, v in x.items():
                if isinstance(v, (dict, list)):
                    walk(v)
        elif isinstance(x, list):
            for i in x:
                walk(i)
    walk(blocks)
    return ' '.join(out).strip()


def fmt_reactions(reactions: Any) -> str:
    if not reactions:
        return ''
    rows = []
    for r in reactions:
        name = r.get('name')
        count = r.get('count')
        users = r.get('users')
        users_str = ','.join(users) if isinstance(users, list) else ''
        rows.append(f"{name}:{count}[{users_str}]")
    return '; '.join(rows)


def fmt_files(files: Any) -> str:
    if not files:
        return ''
    rows = []
    for f in files if isinstance(files, list) else [files]:
        name = f.get('name') or f.get('title')
        mimetype = f.get('mimetype') or f.get('filetype')
        link = f.get('permalink_public') or f.get('permalink') or f.get('url_private')
        rows.append('|'.join([str(name or ''), str(mimetype or ''), str(link or '')]))
    return '; '.join(rows)


def fmt_attachments(atts: Any) -> str:
    if not atts:
        return ''
    rows = []
    for a in atts:
        title = a.get('title') or a.get('fallback')
        url = a.get('original_url') or a.get('title_link') or a.get('from_url')
        rows.append('|'.join([str(title or ''), str(url or '')]))
    return '; '.join(rows)


def to_dt(ts: Any) -> datetime:
    if ts is None:
        return None
    # Slack ts is a string like "1753921602.401409"
    try:
        if isinstance(ts, (int, float)):
            sec = float(ts)
        elif isinstance(ts, str):
            sec = float(ts.split('.')[0])
        else:
            return None
        return datetime.fromtimestamp(sec, tz=timezone.utc)
    except Exception:
        return None


def normalize_messages(msgs: List[Dict[str, Any]]) -> pd.DataFrame:
    rows = []
    for m in msgs:
        ts = m.get('ts')
        dt_utc = to_dt(ts)
        dt_iso = dt_utc.isoformat() if dt_utc else ''
        # Local time based on system timezone
        try:
            dt_local = dt_utc.astimezone().isoformat() if dt_utc else ''
        except Exception:
            dt_local = dt_iso
        text = m.get('text')
        blocks_text = collapse_blocks_text(m.get('blocks'))
        row = {
            'datetime_iso': dt_iso,
            'datetime_local': dt_local,
            'ts': ts,
            'type': m.get('type'),
            'subtype': m.get('subtype'),
            'user_id': m.get('user'),
            'username': m.get('username'),
            'team': m.get('team') or m.get('user_team') or m.get('source_team'),
            'client_msg_id': m.get('client_msg_id'),
            'text': text,
            'text_plain': blocks_text if blocks_text else text,
            'edited_ts': (m.get('edited') or {}).get('ts') if isinstance(m.get('edited'), dict) else m.get('edited'),
            'reactions': fmt_reactions(m.get('reactions')),
            'files': fmt_files(m.get('files')),
            'attachments': fmt_attachments(m.get('attachments')),
            'permalink': m.get('permalink'),
            'thread_ts': m.get('thread_ts'),
            'reply_count': m.get('reply_count'),
            'reply_users': ','.join(m.get('reply_users', [])) if isinstance(m.get('reply_users'), list) else m.get('reply_users'),
        }
        rows.append(row)
    df = pd.DataFrame(rows)
    # Order columns
    col_order = [
        'datetime_iso','datetime_local','ts','type','subtype','user_id','username','team','client_msg_id',
        'text','text_plain','edited_ts','reactions','files','attachments','permalink','thread_ts','reply_count','reply_users'
    ]
    # Add missing columns gracefully
    for c in col_order:
        if c not in df.columns:
            df[c] = ''
    return df[col_order]


def main():
    if len(sys.argv) < 3:
        print("Usage: python slack_json_to_excel.py input.json output.xlsx")
        sys.exit(1)
    in_path = sys.argv[1]
    out_path = sys.argv[2]
    msgs = load_json_flex(in_path)
    df = normalize_messages(msgs)
    # Write Excel
    with pd.ExcelWriter(out_path, engine='openpyxl') as writer:
        df.to_excel(writer, index=False, sheet_name='messages')
    print(f"Wrote {len(df)} rows to {out_path}")

if __name__ == '__main__':
    main()
