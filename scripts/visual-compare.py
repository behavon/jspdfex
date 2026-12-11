"""
브라우저에서 내려받은 PDF를 그림으로 비교한다.

  npm run examples:render                     (Node: examples/output/<lang>/<id>.pdf)
  node scripts/browser-app-check.mjs          (브라우저: .check/app-pdfs/<browser>/<lang>/<id>.pdf)
  python scripts/visual-compare.py

같은 설정으로 만든 PDF끼리만 비교한다.
  1) 한국어판: 브라우저 ↔ Node. 영문판은 설정이 달라 Node와 비교하지 않는다: Node(examples/render-all.ts)는 모든 예제에
     webFonts: 'preset-ko'(Pretendard)를 넣고, 일반 playground(examples/playground/main.ts current())는 예제 설정 그대로라
     폰트를 지정하지 않은 영문판은 Helvetica로 그린다.
  2) 영문판·한국어판: 브라우저끼리(첫 브라우저 ↔ 나머지). 같은 앱·같은 설정이다.
모든 PDF는 MuPDF가 오류 없이 읽어야 한다. 각 쌍의 페이지 수가 같고, 페이지마다 50 dpi 회색조 그림에서 밝기 차이가 32를 넘는 픽셀 비율이 1% 이하여야 한다.
EXPECTED에 적은 예제는 원인이 확인된 차이라 실패로 세지 않고 차이 값만 출력한다.
결과: .check/visual-compare.json, 어긋나면 종료 코드 1. 필요: PyMuPDF, numpy.
"""
import json
import pathlib
import sys

import numpy as np
import pymupdf

REPO = pathlib.Path(__file__).resolve().parent.parent
CHECK = REPO / ".check"
DPI, LEVEL, LIMIT = 50, 32, 0.01

# 브라우저 ↔ Node에서 원인이 확인된 차이: 예제 id → 원인
EXPECTED_VS_NODE = {
    "05-hybrid-svg-and-charts": "래스터 SVG 폴백: Node(examples/render-all.ts noRaster)는 canvas가 없어 1×1 투명 PNG를 넣고, 브라우저는 실제로 래스터화한다",
    "guide-30-theme-and-colors": "playground의 Theme 선택이 config.theme를 바꾼다 (examples/guide/30-theme-and-colors.tsx:11)",
    "guide-42-chartjs": "Chart.js 캔버스 캡처: Node에는 브라우저 DOM 캔버스가 없어 안내 플레이스홀더를 넣고, 브라우저는 실제 Chart.js PNG를 캡처한다",
}


def gray(page):
    pix = page.get_pixmap(dpi=DPI, colorspace=pymupdf.csGRAY)
    return np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width)


def compare(a_path, b_path):
    a, b = pymupdf.open(a_path), pymupdf.open(b_path)
    if a.page_count != b.page_count:
        return {"pages": [a.page_count, b.page_count], "worst": 1.0}
    worst, worst_page = 0.0, 0
    for i in range(a.page_count):
        ga, gb = gray(a[i]), gray(b[i])
        if ga.shape != gb.shape:
            return {"pages": [a.page_count, b.page_count], "worst": 1.0, "page": i + 1}
        frac = float((np.abs(ga.astype(np.int16) - gb.astype(np.int16)) > LEVEL).mean())
        if frac > worst:
            worst, worst_page = frac, i + 1
    return {"pages": [a.page_count, b.page_count], "worst": worst, "page": worst_page}


def main():
    rows, failures = [], []
    root = CHECK / "app-pdfs"
    browsers = sorted(p.name for p in root.iterdir() if p.is_dir()) if root.exists() else []

    def add(kind, a, b, expected):
        r = {"kind": kind, "a": str(a.relative_to(REPO)), "b": str(b.relative_to(REPO)), **compare(a, b)}
        rows.append(r)
        bad = r["pages"][0] != r["pages"][1] or r["worst"] > LIMIT
        if bad and not expected:
            failures.append(f"{kind} {r['a']}: pages {r['pages']}, page {r.get('page')} differs on {r['worst']:.2%} of pixels")
        if expected:
            print(f"  expected {kind} {r['a']}: {r['worst']:.2%} — {expected}")

    for browser in browsers:
        for pdf in sorted((root / browser / "ko").glob("*.pdf")):
            ref = REPO / "examples" / "output" / "ko" / pdf.name
            if not ref.exists():
                failures.append(f"vs-node {pdf}: no Node output {ref}")
                continue
            add(f"{browser}↔node", pdf, ref, EXPECTED_VS_NODE.get(pdf.stem))
    for browser in browsers[1:]:
        for pdf in sorted((root / browser).glob("*/*.pdf")):
            base = root / browsers[0] / pdf.parent.name / pdf.name
            if not base.exists():
                failures.append(f"{browser}↔{browsers[0]} {pdf}: no {browsers[0]} PDF")
                continue
            add(f"{browser}↔{browsers[0]}", pdf, base, None)

    # 모든 PDF(Node 출력 + 브라우저 다운로드)를 MuPDF로 끝까지 그려, 구문 오류·읽을 수 없는 객체가 있으면 실패
    pymupdf.TOOLS.mupdf_display_errors(False)
    parsed = sorted((REPO / "examples" / "output").glob("*/*.pdf")) + sorted(root.glob("*/*/*.pdf"))
    for pdf in parsed:
        pymupdf.TOOLS.reset_mupdf_warnings()
        for page in pymupdf.open(pdf):
            page.get_pixmap(dpi=20)
        warnings = pymupdf.TOOLS.mupdf_warnings()
        if warnings:
            failures.append(f"mupdf {pdf.relative_to(REPO)}: {' / '.join(sorted(set(warnings.splitlines())))}")
    print(f"MuPDF parse: {len(parsed)} PDFs, {sum(1 for f in failures if f.startswith('mupdf'))} with errors")

    (CHECK / "visual-compare.json").write_text(json.dumps({"rows": rows, "failures": failures}, ensure_ascii=False, indent=2), encoding="utf-8")
    for kind in sorted({r["kind"] for r in rows}):
        mine = [r for r in rows if r["kind"] == kind]
        counted = [r["worst"] for r in mine if not (kind.endswith("node") and pathlib.Path(r["a"]).stem in EXPECTED_VS_NODE)]
        print(f"{kind}: {len(mine)} pairs, largest difference (excluding expected) {max(counted or [0]):.2%}")
    for f in failures:
        print(f"  FAIL {f}")
    print(f"{len(rows)} pairs compared, {len(failures)} failures")
    sys.exit(1 if failures or not rows else 0)


if __name__ == "__main__":
    main()
