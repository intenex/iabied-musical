#!/usr/bin/env python3
"""Every shot of a Seedance scene as one batch, to run by hand back to back.

    python3 tools/seedance/batch.py 04

Writes:
  ~/Downloads/seedance/book-NN/NN-<order>-<shot>/  numbered reference stills + prompt.txt, one folder per
                                          shot in run order (that scene's folder is emptied first;
                                          book-01 keeps its original folder and names,
                                          ~/Downloads/seedance/batch/<order>-<shot>/; other scenes' folder
                                          names start with the scene, so no two scenes share a job name)
  out/seedance/NN/batch.html              the run sheet: settings, refs, prompt with a copy button,
                                          and how many takes each shot has in takes.jsonl
Prompts come from the same builder as card.py (bible.json + shots.json), so a fix to either
file shows up in both. Prints each shot's prompt length; anything over 2,000 characters is flagged.
"""
import html, json, shutil, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from card import BIBLE_DIR, ROOT, build_prompt, data_uri, load  # noqa: E402

BATCH_ROOT = Path.home() / "Downloads/seedance"
BATCH_DIR = BATCH_ROOT / "batch"  # book-01's folder


def batch_dir(scene):
    """Each scene has its own folder, so rebuilding one scene never empties another's."""
    return BATCH_DIR if scene == "01" else BATCH_ROOT / f"book-{scene}"


def job_name(scene, shot):
    """A shot's folder name. Outside book-01 it starts with the scene number, so a download named
    after its folder (03-01-w01-a.mp4) can never collide with another scene's (01-w01-a.mp4)."""
    n = f"{shot.get('order', 0):02d}-{shot['id']}"
    return n if scene == "01" else f"{scene}-{n}"


def scene_title(scene):
    for f in sorted((ROOT / "show/book").glob(f"{scene}-*.md")):
        for line in f.read_text().splitlines()[1:12]:
            if line.startswith("title:"):
                return line.split(":", 1)[1].strip()
    return ""


def main():
    scene = sys.argv[1] if len(sys.argv) > 1 else "01"
    bible, shots = load(scene)
    runnable = sorted((s for s in shots["shots"] if "beats" in s), key=lambda s: s.get("order", 999))
    ledger = ROOT / f"show/seedance/{scene}/takes.jsonl"
    takes = {}
    if ledger.exists():
        for line in ledger.read_text().splitlines():
            if line.strip():
                t = json.loads(line); takes.setdefault(t["shot"], []).append(t)

    out_dir = batch_dir(scene)
    if out_dir.exists():
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True)
    e = html.escape
    css_refs = "".join(
        f".r-{k}{{background-image:url({data_uri(BIBLE_DIR / v['file'])})}}" for k, v in bible["refs"].items())
    rows, report = [], []
    for s in runnable:
        settings = {**shots["test"], **s.get("settings", {})}
        prompt = build_prompt(bible, s)
        folder = out_dir / job_name(scene, s)
        folder.mkdir()
        for i, r in enumerate(s.get("refs", []), 1):
            src = BIBLE_DIR / bible["refs"][r]["file"]
            shutil.copy2(src, folder / f"{i}-{src.name}")
        (folder / "prompt.txt").write_text(prompt + "\n")
        n = len(prompt)
        report.append(f"{s.get('order', 0):>3} {s['id']:<6} {settings['seconds']:>2}s refs {len(s.get('refs', []))} "
                      f"{n:>5} chars{'  TOO LONG' if n > 2000 else ''}")
        done = takes.get(s["id"], [])
        state = f"テイク {len(done)} 本" + (f"（最新: {e(done[-1].get('verdict', ''))}）" if done else "")
        refs = "".join(f'<div class="ref r-{r}"><b>{i}</b></div>' for i, r in enumerate(s.get("refs", []), 1))
        lines = "<br>".join(e(l) for l in s.get("lines", []))
        rows.append(f"""<section id="{e(s['id'])}"><h2><span class="n">{s.get('order', 0)}</span> {e(s['id'])} · {e(s.get('setup', ''))}</h2>
<div class="meta"><b>{settings['seconds']} 秒</b> · {e(settings['resolution'])} · {e(settings['aspect'])} · 参考画像 {len(s.get('refs', []))} 枚 · フォルダ <code>{e(folder.name)}</code> · {state}</div>
<div class="row"><div class="refs">{refs}</div><div class="lines">{lines}</div></div>
<details><summary>プロンプト（{n} 文字） <button onclick="cp(this,'{e(s['id'])}')">コピー</button></summary><pre id="p-{e(s['id'])}">{e(prompt)}</pre></details></section>""")

    page = f"""<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><title>book-{e(scene)} 全ショット</title><style>
body{{font:15px/1.6 -apple-system,'Hiragino Sans',sans-serif;background:#14161a;color:#e8e4dc;max-width:1000px;margin:24px auto;padding:0 20px}}
h1{{font-size:22px}} h2{{font-size:17px;margin:0 0 4px}} .n{{display:inline-block;min-width:28px;background:#e2b46b;color:#14161a;border-radius:6px;text-align:center;margin-right:6px}}
section{{background:#1d2026;border:1px solid #2c3038;border-radius:10px;padding:12px 16px;margin:12px 0}}
.meta{{color:#9aa0a8;font-size:13px}} .row{{display:flex;gap:14px;margin:8px 0}} .refs{{display:flex;gap:6px;flex:none}}
.ref{{width:72px;height:48px;border-radius:5px;background-size:cover;background-position:center;position:relative}}
.ref b{{position:absolute;left:3px;top:1px;font-size:12px;background:#000a;border-radius:3px;padding:0 4px}}
.lines{{font-size:14px}} pre{{white-space:pre-wrap;background:#0f1114;border-radius:8px;padding:12px;font:12.5px/1.5 ui-monospace,Menlo,monospace}}
summary{{cursor:pointer;color:#b8bec6}} button{{font:inherit;font-size:13px;background:#e2b46b;color:#14161a;border:0;border-radius:6px;padding:2px 12px;cursor:pointer}}
.box{{background:#2a2418;border:1px solid #e2b46b;border-radius:10px;padding:12px 16px}} code{{background:#0f1114;padding:1px 5px;border-radius:4px}}
{css_refs}</style></head><body>
<h1>book-{e(scene)} {e(scene_title(scene))} · 全 {len(runnable)} ショット</h1>
<div class="box"><b>回し方</b><ol>
<li>番号順に回します。{e(shots.get('run_note', '1〜14 が1周目（各区間に1本ずつ＋インサート。これだけで場面が通ります）、15〜26 が2周目（編集で切り替えるための別アングル）。'))}</li>
<li>各ショット: {e(shots['test']['model'])} · 表示の秒数 · {e(shots['test']['resolution'])} · {e(shots['test']['aspect'])}。参考画像は <code>~/Downloads/seedance/{e(out_dir.name)}/{'' if scene == '01' else e(scene) + '-'}番号-ショット名/</code> の画像を番号順に。プロンプトは同じフォルダの prompt.txt か、下のコピーボタン。</li>
<li>生成ボタンが <b>「Generate · Unlimited」</b> のときだけ押す。クレジット表示なら押さずに教えてください。</li>
<li>できたらダウンロードするだけ。どのショットかは私が中身で判別して記録します。</li></ol></div>
{''.join(rows)}
<script>function cp(b,id){{const t=document.getElementById('p-'+id).textContent;event.preventDefault();
const ok=()=>{{b.textContent='コピーしました';setTimeout(()=>b.textContent='コピー',1500)}};
if(navigator.clipboard)navigator.clipboard.writeText(t).then(ok,fb);else fb();
function fb(){{const a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();document.execCommand('copy');a.remove();ok()}}}}</script>
</body></html>"""
    out = ROOT / f"out/seedance/{scene}/batch.html"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(page)
    print("\n".join(report))
    print(out)


if __name__ == "__main__":
    main()
