#!/usr/bin/env python3
"""Audit HTML, CSS, JSX/TSX and Vue files for common Arabic RTL mistakes.

usage: python3 rtl_audit.py [--strict] <file or folder> [more ...]

Add rtl-audit-ignore in a comment on a line that is intentionally physical.
--strict also fails (exit 1) on warnings.

Reports, with file and line:
  - <html> without lang="ar" and dir="rtl" on pages that contain Arabic text
  - physical left/right CSS (margin-left, padding-right, left:, text-align: left, float: right...)
  - Tailwind physical utilities (ml-, mr-, pl-, pr-, left-, right-, text-left, text-right, rounded-l-...)
  - letter-spacing / tracking and text-transform: uppercase on rules or elements that hold Arabic
  - English words, numbers with symbols, emails or URLs inside Arabic text without <bdi> or dir="ltr"
  - email/tel/url inputs without dir="ltr"
  - arrow/chevron icons that are not flipped for RTL
Standard library only. Exit code 1 when it finds errors, so it can run in CI.
"""
import os, re, sys

EXTS = {'.html', '.htm', '.css', '.scss', '.jsx', '.tsx', '.js', '.ts', '.vue', '.svelte', '.astro', '.liquid'}
ARABIC = re.compile(r'[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]')
PHYS_CSS = re.compile(r'(?<![\w-])(margin-left|margin-right|padding-left|padding-right|border-left|border-right|'
                      r'border-top-left-radius|border-top-right-radius|border-bottom-left-radius|border-bottom-right-radius|'
                      r'left|right)\s*:\s*(?!auto\b)[^;}{]+', re.I)
ALIGN = re.compile(r'(text-align|float|clear)\s*:\s*(left|right)\b', re.I)
TW = re.compile(r'(?<![\w:-])((?:[\w-]+:)*)(-?(?:ml|mr|pl|pr|left|right)-[\w./\[\]-]+|text-(?:left|right)|'
                r'rounded-(?:l|r|tl|tr|bl|br)(?:-[\w-]+)?|border-(?:l|r)(?:-[\w-]+)?|float-(?:left|right)|'
                r'-?space-x-[\w\[\].-]+|-?translate-x-[\w\[\]./-]+|bg-gradient-to-(?:r|l|tr|tl|br|bl))(?![\w-])')
TRACK = re.compile(r'letter-spacing\s*:\s*(?!0\b|normal\b)[^;}{]+|(?<![\w-])tracking-(?!normal\b)[\w\[\].-]+', re.I)
UPPER = re.compile(r'text-transform\s*:\s*uppercase|(?<![\w-])uppercase(?![\w-])', re.I)
LTR_IN_AR = re.compile(r'(?:[\w.+-]+@[\w-]+\.[\w.]+|https?://\S+|\+\d[\d\s-]{6,}|[$€£]\s?\d[\d,.]*(?:\s?[-–]\s?[$€£]?\s?\d[\d,.]*)?|\d[\d,.]*\s?[-–]\s?\d[\d,.]*|'
                       r'[A-Za-z][A-Za-z0-9.+#-]*(?:\s+[A-Za-z][A-Za-z0-9.+#-]*)*)')
ARROW = re.compile(r'(arrow-(?:left|right|forward|back)|chevron-(?:left|right)|ArrowRight|ArrowLeft|ChevronRight|ChevronLeft|'
                   r'caret-(?:left|right)|→|←)', re.I)
FLIP = re.compile(r'rtl:[\w-]*(?:scale-x|rotate|translate)|scaleX\(-1\)|-scale-x-100|rtl-flip|is-rtl-flip', re.I)
IGNORE = re.compile(r'rtl-audit-ignore')
FAKE = re.compile(r'(?<![\w-])direction\s*:\s*rtl|flex-direction\s*:\s*row-reverse|(?<![\w:-])flex-row-reverse(?![\w-])', re.I)
AR_FONTS = re.compile(r'arabic|naskh|kufi|cairo|tajawal|almarai|alexandria|readex|messiri|amiri|rubik|changa|lalezar|harmattan|lateef|scheherazade|markazi|baloo bhaijaan|vazirmatn|noto sans arabic|thmanyah|dubai|29lt|ge ss|tahoma', re.I)

def files(paths):
    for p in paths:
        if os.path.isdir(p):
            for root, dirs, names in os.walk(p):
                dirs[:] = [d for d in dirs if d not in ('node_modules', '.git', '.next', 'dist', 'build', '.vercel')]
                for n in names:
                    if os.path.splitext(n)[1].lower() in EXTS:
                        yield os.path.join(root, n)
        elif os.path.isfile(p):
            yield p

def blank_ltr(s):
    """Blank out every element with dir="ltr", including nested children, keeping line breaks."""
    out, i = [], 0
    for m in re.finditer(r'<(\w+)\b[^>]*\bdir\s*=\s*["\']ltr["\'][^>]*>', s, re.I):
        if m.start() < i:
            continue
        tag, depth, j = m.group(1).lower(), 1, m.end()
        for t in re.finditer(r'<(/?)(\w+)\b[^>]*?(/?)>', s[m.end():]):
            if t.group(2).lower() != tag or t.group(3):
                continue
            depth += -1 if t.group(1) else 1
            if depth == 0:
                j = m.end() + t.end(); break
        out.append(s[i:m.start()]); out.append('\n' * s[m.start():j].count('\n')); i = j
    out.append(s[i:])
    return ''.join(out)

def strip_tags(s):
    return re.sub(r'<[^>]+>', ' ', s)

def audit(path):
    out = []
    try:
        text = open(path, encoding='utf-8', errors='replace').read()
    except OSError as e:
        return [(path, 0, 'error', f'cannot read: {e}')]
    has_ar = bool(ARABIC.search(text))
    ext = os.path.splitext(path)[1].lower()
    lines = text.split('\n')
    add = lambda n, lvl, msg: out.append((path, n, lvl, msg))

    if ext in ('.html', '.htm', '.liquid', '.astro') and has_ar:
        m = re.search(r'<html\b[^>]*>', text, re.I)
        if m:
            tag = m.group(0)
            if not re.search(r'\bdir\s*=\s*["\']rtl', tag, re.I):
                add(text[:m.start()].count('\n') + 1, 'error', '<html> has Arabic content but no dir="rtl"')
            if not re.search(r'\blang\s*=\s*["\']ar', tag, re.I):
                add(text[:m.start()].count('\n') + 1, 'warn', '<html> has Arabic content but lang is not "ar"')

    in_script = False
    font_decls, any_ar_font = [], False
    for i, line in enumerate(lines, 1):
        if re.search(r'<script\b(?![^>]*\bsrc=)', line, re.I):
            in_script = True
        if re.search(r'</script>', line, re.I):
            in_script = False
            continue
        for fm in re.finditer(r'font-family\s*:\s*([^;}{]+)|fontFamily\s*:\s*[\[{]?([^\]}]+)', line):
            val = fm.group(1) or fm.group(2) or ''
            font_decls.append(i)
            if AR_FONTS.search(val):
                any_ar_font = True
        if re.search(r'fonts\.googleapis\.com/css2?\?[^"\']*family=([^"\'&]*)', line) and AR_FONTS.search(line):
            any_ar_font = True
        if IGNORE.search(line):
            continue
        is_js = in_script or ext in ('.js', '.ts') or re.search(r'scroll(?:By|To|Left)', line)
        code = line.split('//')[0] if ext in ('.js', '.ts', '.jsx', '.tsx') else line
        stretch = re.search(r'(?<![\w-])left\s*:\s*0\b', code) and re.search(r'(?<![\w-])right\s*:\s*0\b', code)
        if FAKE.search(code) and not is_js:
            add(i, 'warn', f'"{FAKE.search(code).group(0)}": set dir on <html> (or the block) instead of faking RTL in CSS')
        if not stretch and not is_js:  # left:0 + right:0 together stretch to full width, fine
            for m in PHYS_CSS.finditer(code):
                add(i, 'warn', f'physical "{m.group(0).strip()[:60]}": use the logical property (margin-inline-start, inset-inline-end, ...)')
        for m in (ALIGN.finditer(code) if not is_js else []):
            add(i, 'warn', f'"{m.group(0)}": use start/end so it mirrors')
        if ext in ('.html', '.htm', '.jsx', '.tsx', '.vue', '.svelte', '.astro', '.liquid'):
            for cls in re.findall(r'class(?:Name)?\s*=\s*["\'{`]([^"\'`}]+)', code):
                toks = cls.split()
                stretch = any(t.endswith('left-0') for t in toks) and any(t.endswith('right-0') for t in toks)
                for m in TW.finditer(cls):
                    pre, util = m.group(1), m.group(2)
                    if 'rtl:' in pre or 'ltr:' in pre or (stretch and util in ('left-0', 'right-0')):
                        continue
                    fam = re.sub(r'^-?((?:space|translate)-x|bg-gradient).*$', r'\1', util.lstrip('-'))
                    if fam in ('space-x', 'translate-x', 'bg-gradient') and any(('rtl:' in t or 'ltr:' in t) and fam in t for t in toks):
                        continue
                    hint = 'flip it with an rtl: variant' if util.lstrip('-').startswith(('space-x', 'translate-x', 'bg-gradient')) else 'use ms-/me-/ps-/pe-/start-/end-/text-start/text-end'
                    add(i, 'warn', f'Tailwind "{m.group(0)}": does not follow dir; {hint}')
        if TRACK.search(code):
            if ARABIC.search(code):
                add(i, 'error', 'letter-spacing/tracking on Arabic text: it breaks the joined letters, remove it')
            elif has_ar or ext in ('.css', '.scss'):
                add(i, 'warn', 'letter-spacing/tracking: make sure this rule never applies to Arabic text')
        if UPPER.search(code) and ARABIC.search(code):
            add(i, 'warn', 'uppercase on Arabic text does nothing: use size or weight for hierarchy')
        if ARROW.search(code) and has_ar and not FLIP.search(code):
            add(i, 'info', f'directional icon "{ARROW.search(code).group(0)}": flip it in RTL (rtl:-scale-x-100 or scaleX(-1)) unless it is media/a chart')

    if has_ar and font_decls and not any_ar_font and ext in ('.html', '.htm', '.css', '.scss', '.liquid', '.astro', '.jsx', '.tsx', '.vue'):
        add(font_decls[0], 'warn', 'Arabic content but no Arabic typeface in any font-family: Arabic falls back to a random system font')
    for m in re.finditer(r'<input\b[^>]*>', text, re.I | re.S):
        tag = m.group(0)
        if re.search(r'type\s*=\s*["\'](email|tel|url)', tag, re.I) and not re.search(r'dir\s*=\s*["\']ltr', tag, re.I) and has_ar:
            add(text[:m.start()].count('\n') + 1, 'warn', 'email/tel/url input without dir="ltr"')

    if ext in ('.html', '.htm', '.jsx', '.tsx', '.vue', '.svelte', '.astro', '.liquid'):
        keep = lambda m: '\n' * m.group(0).count('\n')
        clean = re.sub(r'<(script|style)\b.*?</\1>', keep, text, flags=re.S | re.I)
        clean = re.sub(r'<(bdi|code|pre|kbd|samp)\b.*?</\1>', keep, clean, flags=re.S | re.I)
        clean = blank_ltr(clean)
        clean = re.sub(r'&[a-zA-Z]+;|&#\d+;', ' ', clean)
        for i, line in enumerate(clean.split('\n'), 1):
            visible = strip_tags(line)
            if not ARABIC.search(visible):
                continue
            for m in LTR_IN_AR.finditer(visible):
                tok = m.group(0).strip()
                if len(tok) < 2 or tok.lower() in ('px', 'em', 'rem', 'vh', 'vw'):
                    continue
                add(i, 'info', f'"{tok[:40]}" inside Arabic text: wrap it in <bdi> or <span dir="ltr"> so it keeps its order')
    return out

def main(argv):
    strict = '--strict' in argv
    argv = [a for a in argv if a != '--strict']
    if not argv:
        print(__doc__.strip()); return 2
    findings = []
    for f in files(argv):
        findings += audit(f)
    order = {'error': 0, 'warn': 1, 'info': 2}
    findings.sort(key=lambda x: (x[0], x[1], order[x[2]]))
    for path, line, lvl, msg in findings:
        print(f'{path}:{line}: {lvl}: {msg}')
    counts = {k: sum(1 for x in findings if x[2] == k) for k in order}
    print(f'\n{counts["error"]} errors, {counts["warn"]} warnings, {counts["info"]} notes')
    return 1 if counts['error'] or (strict and counts['warn']) else 0

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
