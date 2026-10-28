"""Night type pass for the Observatory's room stylesheets: labels read like the musical's site, not a lab notebook.
  - tiny HTML type grows (8-12.5px -> 10.5-14px); SVG drawing text keeps its size (selectors naming svg/text/tspan)
  - all-caps labels become sentence case with normal tracking (the kit keeps caps for its one kicker)
  python3 typepass.py <root> [--apply]
"""
import re, sys, os, collections
SIZE = {8: 10.5, 8.5: 11, 9: 11.5, 9.5: 12, 10: 12, 10.5: 12.5, 11: 13, 11.5: 13.5, 12: 13.5, 12.5: 14}
def bump(v):
    f = float(v)
    if f < 8: return None
    n = SIZE.get(f)
    if n is None: return None
    return ('%g' % n)
SVGISH = re.compile(r'(^|[\s>+~,(])(svg|text|tspan|textPath|circle|path|rect|line|g|foreignObject)\b|[ ]text\b|-svg|\.svg|svg-', re.I)

def transform_block(selector, body, stats):
    out = body
    skip_size = bool(SVGISH.search(selector))
    if not skip_size:
        def fs(m):
            n = bump(m.group(2))
            if n is None: return m.group(0)
            stats['size'] += 1
            return m.group(1) + n + 'px'
        out = re.sub(r'(font-size\s*:\s*)(\d+(?:\.\d+)?)px', fs, out)
        def fshort(m):
            n = bump(m.group(2))
            if n is None: return m.group(0)
            stats['size'] += 1
            return m.group(1) + n + 'px' + m.group(3)
        out = re.sub(r'(font\s*:\s*(?:[a-z-]+\s+|\d{3}\s+)*)(\d+(?:\.\d+)?)px(\s*/|\s)', fshort, out)
    if re.search(r'text-transform\s*:\s*uppercase', out):
        out = re.sub(r'text-transform\s*:\s*uppercase', 'text-transform:none', out)
        stats['caps'] += 1
        def ls(m):
            val, unit = float(m.group(2)), m.group(3)
            if (unit == 'em' and val >= 0.05) or (unit == 'px' and val >= 0.8):
                stats['track'] += 1
                return m.group(1) + '.01em'
            return m.group(0)
        out = re.sub(r'(letter-spacing\s*:\s*)(\d*\.?\d+)(em|px)', ls, out)
    return out

def process(css, stats):
    comments = []
    def hide(m):
        comments.append(m.group(0)); return '\x00%d\x00' % (len(comments) - 1)
    css = re.sub(r'/\*.*?\*/', hide, css, flags=re.S)
    text = _process(css, stats)
    return re.sub(r'\x00(\d+)\x00', lambda m: comments[int(m.group(1))], text)

def _process(css, stats):
    # walk blocks: selector{body} with nesting for @media/@supports
    res, i, n = [], 0, len(css)
    def parse(i, depth):
        out = []
        while i < n:
            j = css.find('{', i); k = css.find('}', i)
            if k != -1 and (j == -1 or k < j):
                if depth == 0:   # a stray closing brace at the top level: keep it and go on
                    out.append(css[i:k + 1]); i = k + 1; continue
                out.append(css[i:k]); return ''.join(out), k
            if j == -1:
                out.append(css[i:]); return ''.join(out), n
            sel = css[i:j]
            if sel.strip().startswith('@') and not sel.strip().startswith(('@font-face', '@page')):
                inner, end = parse(j + 1, depth + 1)
                out.append(sel + '{' + inner + '}'); i = end + 1
            else:
                end = css.find('}', j)
                body = css[j + 1:end]
                if sel.strip().startswith('@'): out.append(sel + '{' + body + '}')
                else: out.append(sel + '{' + transform_block(sel, body, stats) + '}')
                i = end + 1
        return ''.join(out), n
    text, _ = parse(0, 0)
    return text

def main():
    root = sys.argv[1]; apply = '--apply' in sys.argv
    stats = collections.Counter(); files = 0
    for dp, dn, fn in os.walk(root):
        for f in fn:
            if not f.endswith('.css') or f == 'night-theme.css': continue
            p = os.path.join(dp, f)
            if 'home-cinema' in p: continue
            src = open(p, encoding='utf8').read()
            dst = process(src, stats)
            if dst != src:
                files += 1
                if apply: open(p, 'w', encoding='utf8').write(dst)
    print('files', files, dict(stats))
main()
