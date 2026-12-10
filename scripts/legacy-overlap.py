"""
예제 샘플이 원본 문서의 문장을 그대로 쓰지 않는지 검사한다 ("다만 내용이랑 이미지는 바꿔줘").
원본은 legacy/samples/(.gitignore, 로컬에만 있음), 예제 출력은 examples/output/<lang>/sample-*.pdf (npm run examples:render).

  python scripts/legacy-overlap.py

각 예제 PDF와 각 원본 PDF의 글자를 단어로 나눠, 5단어 이상 연속으로 같은 구간을 출력한다. 구간이 하나라도 있으면 종료 코드 1.
기준은 2026-12-09에 8에서 5로 낮췄다. 8이면 고유명사만 바꾼 문장이 빠져나간다
(예: 원본 문장을 쓰고 기관 이름만 바꾼 "have been violated you may file a complaint with ...").
PNG 원본(Invoice Light, Menu=Off, Page two, YourName_CV)은 글자를 뽑을 수 없어 대조하지 않는다. 대응 예제(sample-09·10·11)는 화면으로 대조했다.
이미지: 예제가 legacy/ 파일을 참조하지 않는지 함께 본다(예제 이미지는 examples/samples/shared.tsx가 만드는 SVG).
필요: PyMuPDF.
"""
import pathlib
import re
import sys

import pymupdf

REPO = pathlib.Path(__file__).resolve().parent.parent
N = 5


def words(p):
    text = " ".join(page.get_text() for page in pymupdf.open(p))
    return re.findall(r"[A-Za-z가-힣0-9']+", text.lower())


def shingles(ws):
    return {" ".join(ws[i:i + N]) for i in range(len(ws) - N + 1)}


def spans(ws, common):
    out, i = [], 0
    while i <= len(ws) - N:
        if " ".join(ws[i:i + N]) in common:
            j = i
            while j <= len(ws) - N and " ".join(ws[j:j + N]) in common:
                j += 1
            out.append(" ".join(ws[i:j + N - 1]))
            i = j + N - 1
        else:
            i += 1
    return out


def main():
    legacy_dir = REPO / "legacy" / "samples"
    if not legacy_dir.exists():
        print("legacy/samples가 없어 검사할 수 없다 (로컬 전용 폴더)")
        sys.exit(1)
    originals = {p.name: shingles(words(p)) for p in sorted(legacy_dir.glob("*.pdf"))}
    outputs = sorted((REPO / "examples" / "output").glob("*/sample-*.pdf"))
    failures = []
    for out in outputs:
        ws = words(out)
        for name, sh in originals.items():
            found = spans(ws, shingles(ws) & sh)
            if found:
                failures.append(f"{out.relative_to(REPO)} ↔ legacy/samples/{name}: {len(found)} spans")
                for s in found:
                    print(f"  {out.parent.name}/{out.stem} ↔ {name}: \"{s[:160]}\"")
    refs = [str(p.relative_to(REPO)) for p in (REPO / "examples").rglob("*.ts*") if "legacy" in p.read_text(encoding="utf-8")]
    if refs:
        failures.append(f"examples referencing legacy/: {', '.join(refs)}")
    print(f"{len(originals)} originals × {len(outputs)} example PDFs, examples referencing legacy/: {len(refs)}")
    for f in failures:
        print(f"FAIL {f}")
    sys.exit(1 if failures or not outputs else 0)


if __name__ == "__main__":
    main()
