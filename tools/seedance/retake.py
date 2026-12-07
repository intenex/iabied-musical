#!/usr/bin/env python3
"""A retake set: only the shots named, with today's prompts, to run by hand.

    python3 tools/seedance/retake.py 01 w11-a w01-b w01-a --why "the vest and the ice cube"

Writes:
  ~/Downloads/seedance/retakes/book-NN/rt-NN-<shot>/  numbered reference stills + prompt.txt
                                                      (the scene's retake folder is emptied first)
  out/seedance/NN/retakes.html                         the run sheet: settings, refs, prompt + copy button

The folder names start with rt- so a downloaded retake is never mistaken for the first take of
the same shot. Retakes use the settings of the takes already in the cut (`retake_settings` in
shots.json), so a retake matches the shots around it. Nothing here touches Faceloom or any folder
another program reads (see EDIT.md): the user runs each shot and downloads it.
"""
import html, json, shutil, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from card import BIBLE_DIR, ROOT, build_prompt, data_uri, load  # noqa: E402

RETAKE_ROOT = Path.home() / "Downloads/seedance/retakes"


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    why = sys.argv[sys.argv.index("--why") + 1] if "--why" in sys.argv else ""
    if why:
        args.remove(why)
    if len(args) < 2:
        sys.exit(__doc__)
    scene, ids = args[0], args[1:]
    bible, shots = load(scene)
    by_id = {s["id"]: s for s in shots["shots"]}
    missing = [i for i in ids if i not in by_id]
    if missing:
        sys.exit(f"no such shot: {', '.join(missing)}")
    settings = {**shots["test"], **shots.get("retake_settings", {})}
    out_dir = RETAKE_ROOT / f"book-{scene}"
    if out_dir.exists():
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True)
    e = html.escape
    rows = []
    for n, sid in enumerate(ids, 1):
        s = by_id[sid]
        prompt = build_prompt(bible, s)
        folder = out_dir / f"rt-{n:02d}-{sid}"
        folder.mkdir()
        thumbs = []
        for i, r in enumerate(s.get("refs", []), 1):
            src = BIBLE_DIR / bible["refs"][r]["file"]
            shutil.copy2(src, folder / f"{i}-{src.name}")
            thumbs.append(f'<figure><img src="{data_uri(src)}"><figcaption><b>{i}</b> {e(src.name)}</figcaption></figure>')
        (folder / "prompt.txt").write_text(prompt + "\n")
        rows.append(f"""<section><h2>{n}. {e(sid)} <small>{e(s.get('setup', ''))} · {len(prompt)} 文字</small></h2>
<div class="refs">{''.join(thumbs)}</div>
<details><summary>プロンプト</summary><pre id="p{n}">{e(prompt)}</pre></details>
<button onclick="copyP({n},this)">プロンプトをコピー</button> <code>{e(str(folder).replace(str(Path.home()), '~'))}</code></section>""")
    sheet = ROOT / f"out/seedance/{scene}/retakes.html"
    sheet.parent.mkdir(parents=True, exist_ok=True)
    sheet.write_text(f"""<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><title>book-{e(scene)} 撮り直し</title>
<style>body{{font:15px/1.6 -apple-system,'Hiragino Sans',sans-serif;background:#14161a;color:#e8e4dc;max-width:1000px;margin:24px auto;padding:0 20px}}
section{{background:#1d2026;border:1px solid #2c3038;border-radius:10px;padding:12px 18px;margin:14px 0}} h2{{font-size:18px;margin:0 0 8px}} small{{color:#9aa0a8;font-weight:normal}}
.refs{{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}} figure{{margin:0}} img{{width:100%;border-radius:6px}} figcaption{{font-size:12px;color:#b8bec6}}
pre{{white-space:pre-wrap;background:#0f1114;border-radius:8px;padding:12px;font:12px/1.5 ui-monospace,Menlo,monospace}}
button{{font:inherit;font-size:13px;background:#e2b46b;color:#14161a;border:0;border-radius:6px;padding:3px 12px;cursor:pointer}}
.box{{background:#2a2418;border:1px solid #e2b46b;border-radius:10px;padding:12px 16px}} code{{background:#0f1114;padding:1px 5px;border-radius:4px;font-size:12px}}</style></head><body>
<h1>book-{e(scene)} 撮り直し · {len(ids)} ショット</h1>
<div class="box">{('<p><b>理由:</b> ' + e(why) + '</p>') if why else ''}<ol>
<li>各ショット: <b>{e(settings['model'])} · {settings['seconds']} 秒 · {e(settings['resolution'])} · {e(settings['aspect'])}</b>（今のカットに入っているテイクと同じ設定）。</li>
<li>参考画像は各フォルダの画像を番号順に、プロンプトは prompt.txt か下のボタンで。</li>
<li>生成ボタンが <b>「Generate · Unlimited」</b> のときだけ押す。クレジット表示なら押さずに教えてください。</li>
<li>ダウンロードするだけで、毎時の確認で取り込んでカットに入れます。</li></ol></div>
{''.join(rows)}
<script>function copyP(n,b){{const t=document.getElementById('p'+n).textContent;navigator.clipboard.writeText(t).then(()=>{{b.textContent='コピーしました';setTimeout(()=>b.textContent='プロンプトをコピー',1500)}})}}</script>
</body></html>""")
    print(json.dumps({"folder": str(out_dir), "sheet": str(sheet), "shots": ids}, ensure_ascii=False))


if __name__ == "__main__":
    main()
