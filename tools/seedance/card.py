#!/usr/bin/env python3
"""Make the next shot card for a Seedance scene.

    python3 tools/seedance/card.py 01 w01-a           # card for shot w01-a of book-01
    python3 tools/seedance/card.py 01 w01-a --no-copy # don't put the prompt on the clipboard

The user runs every generation by hand in Faceloom's Video Studio (its
acceptable-use policy forbids agents and browser automation, see
docs/progress/seedance.md). This script does everything around that click:

  * joins show/seedance/bible/bible.json and the shot from show/seedance/NN/shots.json
    into one prompt (the only place prompt text lives is those two files);
  * copies the shot's reference stills, numbered in upload order, plus prompt.txt
    into ~/Downloads/seedance/next/ (the folder is emptied first; it holds nothing else);
  * puts the prompt on the macOS clipboard;
  * writes a self-contained HTML card to out/seedance/NN/cards/<shot>-tNN.html.
For the whole scene at once use tools/seedance/batch.py. Downloads come in through
tools/seedance/watch.py and are filed as takes with tools/seedance/take.py.
"""
import base64, hashlib, html, json, os, shutil, subprocess, sys, time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BIBLE_DIR = ROOT / "show/seedance/bible"
NEXT_DIR = Path.home() / "Downloads/seedance/next"


def load(scene):
    bible = json.loads((BIBLE_DIR / "bible.json").read_text())
    shots = json.loads((ROOT / f"show/seedance/{scene}/shots.json").read_text())
    return bible, shots


def build_prompt(bible, shot):
    refs = shot.get("refs", [])
    parts = []
    if refs:  # "References: @1 and @2 = June; @3 = Felix; @4 = the kitchen." (Faceloom tags uploads @1, @2, ...)
        groups = []
        for i, r in enumerate(refs, 1):
            label = bible["refs"][r]["label"]
            if groups and groups[-1][1] == label:
                groups[-1][0].append(f"@{i}")
            else:
                groups.append(([f"@{i}"], label))
        parts.append("References: " + "; ".join(
            f"{' and '.join(n)} = {label}" for n, label in groups) + ".")
    parts += [bible["characters"][c] for c in shot.get("cast", [])]
    if shot.get("set"):
        parts.append(bible["set"][shot["set"]])
    if shot.get("props"):
        parts.append(shot["props"])
    parts.append("Shot: " + shot["camera"])
    parts += shot["beats"]
    voices = " ".join(bible["voices"][v] for v in shot.get("voices", []))
    # a set may bring its own light (bible["set_style"][<set>], e.g. the grey before dawn); otherwise the night look
    style = bible.get("set_style", {}).get(shot.get("set"), bible["style"])
    parts += [(voices + " " if voices else "") + bible["sound"], style, bible["avoid"]]
    return "\n\n".join(parts)


def take_number(scene, shot_id):
    ledger = ROOT / f"show/seedance/{scene}/takes.jsonl"
    n = 0
    if ledger.exists():
        for line in ledger.read_text().splitlines():
            if line.strip() and json.loads(line).get("shot") == shot_id:
                n += 1
    return n + 1


def data_uri(path):
    return "data:image/jpeg;base64," + base64.b64encode(path.read_bytes()).decode()


def card_html(scene, shot, take, prompt, settings, ref_files):
    e = html.escape
    imgs = "".join(
        f'<figure><img src="{data_uri(p)}"><figcaption><b>{i}</b> {e(p.name)}</figcaption></figure>'
        for i, p in enumerate(ref_files, 1))
    lines = "".join(f"<li>{e(l)}</li>" for l in shot.get("lines", []))
    return f"""<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8">
<title>ショットカード {e(shot['id'])} t{take:02d}</title>
<style>
body{{font:15px/1.6 -apple-system,'Hiragino Sans',sans-serif;background:#14161a;color:#e8e4dc;max-width:980px;margin:24px auto;padding:0 20px}}
h1{{font-size:22px;margin:0 0 4px}} .sub{{color:#9aa0a8;margin-bottom:18px}}
.box{{background:#1d2026;border:1px solid #2c3038;border-radius:10px;padding:14px 18px;margin:14px 0}}
.set td{{padding:2px 14px 2px 0}} .set td:first-child{{color:#9aa0a8}}
.warn{{border-color:#e2b46b;background:#2a2418}}
.refs{{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}}
figure{{margin:0}} img{{width:100%;border-radius:6px;display:block}} figcaption{{font-size:13px;color:#b8bec6}}
pre{{white-space:pre-wrap;background:#0f1114;border-radius:8px;padding:14px;font:13px/1.5 ui-monospace,Menlo,monospace}}
button{{font:inherit;background:#e2b46b;color:#14161a;border:0;border-radius:8px;padding:6px 16px;cursor:pointer}}
ol li{{margin:4px 0}} code{{background:#0f1114;padding:1px 5px;border-radius:4px}}
</style></head><body>
<h1>ショットカード: {e(shot['id'])}（{e(shot.get('setup',''))}） テイク {take}</h1>
<div class="sub">book-{e(scene)} · 区間 {e(shot.get('window',''))} · {e(shot.get('why',''))}</div>
<div class="box"><b>この区間の台詞</b><ul>{lines}</ul></div>
<div class="box"><b>手順</b><ol>
<li>Faceloom の <b>Video Studio</b> を開く</li>
<li>設定:<table class="set">
<tr><td>モデル</td><td><b>{e(settings['model'])}</b></td></tr>
<tr><td>長さ</td><td><b>{settings['seconds']} 秒</b></td></tr>
<tr><td>解像度</td><td><b>{e(settings['resolution'])}</b></td></tr>
<tr><td>縦横比</td><td><b>{e(settings['aspect'])}</b></td></tr>
<tr><td>終わりのフレーム / シード</td><td>なし / 空欄（シード値が表示されたら教えてください）</td></tr></table></li>
<li>参考画像: <code>~/Downloads/seedance/next/</code> の {len(ref_files)} 枚を<b>番号順に</b>追加（上限が少なければ番号の小さい順）</li>
<li>プロンプト: <b>クリップボードに入っています</b>（Cmd+V）。下のボタンでもコピーできます</li>
<li>生成ボタン以外は何も押さずに確認</li></ol></div>
<div class="box warn">生成ボタンが <b>「Generate · Unlimited」</b> と表示されているときだけ押してください。クレジットの数字が出ていたら押さずに教えてください。</div>
<div class="box"><b>終わったら</b>: 動画をダウンロード（<code>~/Downloads</code> に保存されれば自動で取り込みます）</div>
<div class="box"><b>参考画像</b><div class="refs">{imgs}</div></div>
<div class="box"><b>プロンプト</b> <button onclick="copyPrompt(this)">コピー</button><pre id="p">{e(prompt)}</pre></div>
<script>
function copyPrompt(b){{const t=document.getElementById('p').textContent;
const done=()=>{{b.textContent='コピーしました';setTimeout(()=>b.textContent='コピー',1500)}};
if(navigator.clipboard)navigator.clipboard.writeText(t).then(done,fallback);else fallback();
function fallback(){{const a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();document.execCommand('copy');a.remove();done()}}}}
</script></body></html>"""


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) != 2:
        sys.exit(__doc__)
    scene, shot_id = args
    bible, shots = load(scene)
    shot = next((s for s in shots["shots"] if s["id"] == shot_id), None)
    if not shot or "beats" not in shot:
        sys.exit(f"shot {shot_id} not found or not written yet (no beats)")
    settings = {**shots["test"], **shot.get("settings", {})}
    prompt = build_prompt(bible, shot)
    take = take_number(scene, shot_id)

    NEXT_DIR.mkdir(parents=True, exist_ok=True)
    for old in NEXT_DIR.iterdir():
        if old.is_file():
            old.unlink()
    ref_files = []
    for i, r in enumerate(shot.get("refs", []), 1):
        src = BIBLE_DIR / bible["refs"][r]["file"]
        dst = NEXT_DIR / f"{i}-{src.name}"
        shutil.copy2(src, dst)
        ref_files.append(dst)
    (NEXT_DIR / "prompt.txt").write_text(prompt + "\n")

    out = ROOT / f"out/seedance/{scene}"
    (out / "cards").mkdir(parents=True, exist_ok=True)
    card = out / "cards" / f"{shot_id}-t{take:02d}.html"
    card.write_text(card_html(scene, shot, take, prompt, settings, ref_files))
    if "--no-copy" not in sys.argv:
        subprocess.run(["pbcopy"], input=prompt.encode(), check=True)
    print(json.dumps({"card": str(card), "take": take, "prompt_chars": len(prompt),
                      "prompt_sha": hashlib.sha1(prompt.encode()).hexdigest()[:10], "refs_dir": str(NEXT_DIR)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
