/**
 * Chart.js capture tests — run in real browsers (Chromium, Firefox, WebKit) via `npm run test:browser`,
 * plus Node fallback verification for guide example 42 via `npm test`.
 */
import { describe, expect, it, vi } from 'vitest';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Legend,
  LinearScale,
  Title,
} from 'chart.js';
import { Document, Page, Image, Text, captureChartsSequentially, measurePdf, renderPdfToBytes } from 'behavon-jspdfex';
import guide42 from '../examples/guide/42-chartjs';
import { inBrowser } from './isolated';
import { RAW } from './helpers';

Chart.register(BarController, BarElement, DoughnutController, ArcElement, CategoryScale, LinearScale, Legend, Title);

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function readPngSize(bytes: Uint8Array): { width: number; height: number } {
  expect(Array.from(bytes.subarray(0, 8))).toEqual(PNG_MAGIC);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

/** Count /Subtype /Image XObjects inside a raw PDF byte stream (excludes /SMask alpha masks by checking unique image XObjects or comparing counts). */
function countPdfImageXObjects(pdf: Uint8Array): number {
  const latin1 = new TextDecoder('latin1').decode(pdf);
  // Each embedded PNG with alpha adds 1 main Image + 1 SMask Image (2 per unique PNG); without alpha, 1 per unique PNG.
  return (latin1.match(/\/Subtype\s*\/Image\b/g) ?? []).length;
}

/** Decode PNG bytes and inspect drawn pixels + top-left corner RGBA. */
async function inspectPngPixels(bytes: Uint8Array): Promise<{ opaque: number; distinctColors: number; corner: [number, number, number, number] }> {
  const bitmap = await createImageBitmap(new Blob([bytes as BlobPart], { type: 'image/png' }));
  try {
    const cv = document.createElement('canvas');
    cv.width = bitmap.width;
    cv.height = bitmap.height;
    const g = cv.getContext('2d')!;
    g.drawImage(bitmap, 0, 0);
    const { data } = g.getImageData(0, 0, cv.width, cv.height);
    const corner: [number, number, number, number] = [data[0]!, data[1]!, data[2]!, data[3]!];
    let opaque = 0;
    const colors = new Set<number>();
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3]! > 0) {
        opaque++;
        if (colors.size < 32) {
          colors.add((data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!);
        }
      }
    }
    cv.width = 0;
    cv.height = 0;
    return { opaque, distinctColors: colors.size, corner };
  } finally {
    bitmap.close();
  }
}

describe('Chart.js captureChartsSequentially', () => {
  it.skipIf(!inBrowser)('captures bar and doughnut charts at w×pixelRatio, draws pixels, calls destroy(), and deduplicates alias in PDF', async () => {
    const canvases: HTMLCanvasElement[] = [];
    const destroySpies: Array<ReturnType<typeof vi.spyOn>> = [];

    const charts = await captureChartsSequentially({
      pixelRatio: 2,
      items: [
        {
          key: 'bar',
          w: 480,
          h: 200,
          render: (canvas, pixelRatio) => {
            expect(pixelRatio).toBe(2);
            canvas.width = 480;
            canvas.height = 200;
            canvases.push(canvas);
            const chart = new Chart(canvas, {
              type: 'bar',
              data: {
                labels: ['Q1', 'Q2', 'Q3', 'Q4'],
                datasets: [{ label: 'Revenue', data: [42, 68, 55, 91], backgroundColor: '#2E5DCC' }],
              },
              options: {
                animation: false,
                responsive: false,
                devicePixelRatio: pixelRatio,
                plugins: { legend: { display: false } },
              },
            });
            destroySpies.push(vi.spyOn(chart, 'destroy'));
            return chart;
          },
        },
        {
          key: 'donut',
          w: 220,
          h: 220,
          render: (canvas, pixelRatio) => {
            expect(pixelRatio).toBe(2);
            canvas.width = 220;
            canvas.height = 220;
            canvases.push(canvas);
            const chart = new Chart(canvas, {
              type: 'doughnut',
              data: {
                labels: ['A', 'B', 'C'],
                datasets: [{ data: [50, 30, 20], backgroundColor: ['#2E5DCC', '#1D82FF', '#F59E0B'] }],
              },
              options: {
                animation: false,
                responsive: false,
                devicePixelRatio: pixelRatio,
                plugins: { legend: { display: false } },
              },
            });
            destroySpies.push(vi.spyOn(chart, 'destroy'));
            return chart;
          },
        },
      ],
    });

    expect(readPngSize(charts.bar!)).toEqual({ width: 960, height: 400 });
    expect(readPngSize(charts.donut!)).toEqual({ width: 440, height: 440 });

    const barPixels = await inspectPngPixels(charts.bar!);
    const donutPixels = await inspectPngPixels(charts.donut!);
    expect(barPixels.opaque).toBeGreaterThan(5_000);
    expect(barPixels.distinctColors).toBeGreaterThan(1);
    expect(donutPixels.opaque).toBeGreaterThan(5_000);
    expect(donutPixels.distinctColors).toBeGreaterThan(2);

    // destroy() called once per chart, Chart.getChart deregistered, canvases reset to 0×0
    expect(destroySpies).toHaveLength(2);
    for (const spy of destroySpies) expect(spy).toHaveBeenCalledTimes(1);
    for (const cv of canvases) {
      expect(Chart.getChart(cv)).toBeUndefined();
      expect([cv.width, cv.height]).toEqual([0, 0]);
    }

    // Embed captured PNGs with shared alias vs distinct aliases to verify PDF deduplication
    const withSharedAlias = await renderPdfToBytes(
      <Document title="Chart.js shared alias">
        <Page p={40} gap={12}>
          <Text size={16} bold>Chart.js capture</Text>
          <Image src={charts.bar!} w={480} alias="bar" />
          <Image src={charts.bar!} w={240} alias="bar" />
          <Image src={charts.donut!} w={220} alias="donut" />
        </Page>
      </Document>,
      { ...RAW, onOverflow: () => {} },
    );
    const withDistinctAliases = await renderPdfToBytes(
      <Document title="Chart.js distinct aliases">
        <Page p={40} gap={12}>
          <Text size={16} bold>Chart.js capture</Text>
          <Image src={charts.bar!} w={480} alias="bar-1" />
          <Image src={charts.bar!} w={240} alias="bar-2" />
          <Image src={charts.donut!} w={220} alias="donut" />
        </Page>
      </Document>,
      { ...RAW, onOverflow: () => {} },
    );
    expect(String.fromCharCode(...withSharedAlias.subarray(0, 5))).toBe('%PDF-');
    // 2 unique RGBA PNGs (Image + SMask each = 4) vs 3 stored separately (6)
    expect(countPdfImageXObjects(withSharedAlias)).toBe(4);
    expect(countPdfImageXObjects(withDistinctAliases)).toBe(6);
    expect(withSharedAlias.byteLength).toBeLessThan(withDistinctAliases.byteLength);
  });

  it.skipIf(!inBrowser)('honors default pixelRatio (2x) and custom pixelRatio (3x) via render second argument', async () => {
    const outDefault = await captureChartsSequentially({
      items: [
        {
          key: 'def',
          w: 180,
          h: 90,
          render: (canvas, pixelRatio) => {
            expect(pixelRatio).toBe(2);
            canvas.width = 180;
            canvas.height = 90;
            return new Chart(canvas, {
              type: 'bar',
              data: { labels: ['A', 'B'], datasets: [{ data: [10, 20], backgroundColor: '#2E5DCC' }] },
              options: { animation: false, responsive: false, devicePixelRatio: pixelRatio, plugins: { legend: { display: false } } },
            });
          },
        },
      ],
    });
    expect(readPngSize(outDefault.def!)).toEqual({ width: 360, height: 180 });

    const out3x = await captureChartsSequentially({
      pixelRatio: 3,
      items: [
        {
          key: 'hi',
          w: 200,
          h: 100,
          render: (canvas, pixelRatio) => {
            expect(pixelRatio).toBe(3);
            canvas.width = 200;
            canvas.height = 100;
            return new Chart(canvas, {
              type: 'bar',
              data: { labels: ['A', 'B'], datasets: [{ data: [10, 20], backgroundColor: '#1D82FF' }] },
              options: { animation: false, responsive: false, devicePixelRatio: pixelRatio, plugins: { legend: { display: false } } },
            });
          },
        },
      ],
    });
    expect(readPngSize(out3x.hi!)).toEqual({ width: 600, height: 300 });
    expect((await inspectPngPixels(out3x.hi!)).opaque).toBeGreaterThan(1_000);
  });

  it.skipIf(!inBrowser)('awaits async render returning Promise<Chart>, destroys it, and cleans up earlier charts when a later item fails', async () => {
    let firstCanvas: HTMLCanvasElement | undefined;
    let firstDestroy: ReturnType<typeof vi.spyOn> | undefined;

    const asyncOut = await captureChartsSequentially({
      items: [
        {
          key: 'asyncBar',
          w: 240,
          h: 120,
          render: async (canvas, pixelRatio) => {
            await Promise.resolve();
            canvas.width = 240;
            canvas.height = 120;
            firstCanvas = canvas;
            const chart = new Chart(canvas, {
              type: 'bar',
              data: { labels: ['1분기', '2분기'], datasets: [{ data: [30, 70], backgroundColor: '#2E5DCC' }] },
              options: { animation: false, responsive: false, devicePixelRatio: pixelRatio, plugins: { legend: { display: false } } },
            });
            firstDestroy = vi.spyOn(chart, 'destroy');
            return chart;
          },
        },
      ],
    });
    expect(readPngSize(asyncOut.asyncBar!)).toEqual({ width: 480, height: 240 });
    expect(firstDestroy).toHaveBeenCalledTimes(1);
    expect(Chart.getChart(firstCanvas!)).toBeUndefined();

    // If the 2nd item throws, the 1st chart is already destroyed and its canvas is 0×0
    let cv1: HTMLCanvasElement | undefined;
    let destroy1: ReturnType<typeof vi.spyOn> | undefined;
    await expect(
      captureChartsSequentially({
        items: [
          {
            key: 'ok',
            w: 160,
            h: 80,
            render: (canvas, pixelRatio) => {
              canvas.width = 160;
              canvas.height = 80;
              cv1 = canvas;
              const c = new Chart(canvas, {
                type: 'bar',
                data: { labels: ['X'], datasets: [{ data: [10], backgroundColor: '#2E5DCC' }] },
                options: { animation: false, responsive: false, devicePixelRatio: pixelRatio, plugins: { legend: { display: false } } },
              });
              destroy1 = vi.spyOn(c, 'destroy');
              return c;
            },
          },
          {
            key: 'boom',
            w: 160,
            h: 80,
            render: () => {
              throw new Error('chart render boom');
            },
          },
        ],
      }),
    ).rejects.toThrow(/chart render boom/);
    expect(destroy1).toHaveBeenCalledTimes(1);
    expect(Chart.getChart(cv1!)).toBeUndefined();
    expect([cv1!.width, cv1!.height]).toEqual([0, 0]);
  });

  it.skipIf(!inBrowser)('default canvas is transparent and a beforeDraw plugin paints an opaque white background', async () => {
    const whiteBg = {
      id: 'whiteBg',
      beforeDraw(chart: Chart) {
        const { ctx, width, height } = chart;
        ctx.save();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      },
    };
    const out = await captureChartsSequentially({
      pixelRatio: 2,
      items: [
        {
          key: 'transparent',
          w: 160,
          h: 80,
          render: (canvas, pr) => {
            canvas.width = 160;
            canvas.height = 80;
            return new Chart(canvas, {
              type: 'bar',
              data: { labels: ['A'], datasets: [{ data: [50], backgroundColor: '#2E5DCC' }] },
              options: { animation: false, responsive: false, devicePixelRatio: pr, plugins: { legend: { display: false } } },
            });
          },
        },
        {
          key: 'opaque',
          w: 160,
          h: 80,
          render: (canvas, pr) => {
            canvas.width = 160;
            canvas.height = 80;
            return new Chart(canvas, {
              type: 'bar',
              data: { labels: ['A'], datasets: [{ data: [50], backgroundColor: '#2E5DCC' }] },
              options: { animation: false, responsive: false, devicePixelRatio: pr, plugins: { legend: { display: false } } },
              plugins: [whiteBg],
            });
          },
        },
      ],
    });
    expect((await inspectPngPixels(out.transparent!)).corner[3]).toBe(0);
    expect((await inspectPngPixels(out.opaque!)).corner).toEqual([255, 255, 255, 255]);
  });

  it.skipIf(!inBrowser)('guide example 42 renders 1 page with 0 diagnostics in both en and ko in the browser', async () => {
    const variant = { format: 'a4' as const, unit: 'pt' as const, orientation: 'portrait' as const };
    for (const lang of ['en', 'ko'] as const) {
      const tree = await guide42.build(variant, lang);
      const cfg = { ...RAW, ...guide42.config, webFonts: false as const, onOverflow: () => {} };
      const m = await measurePdf(tree, cfg);
      expect(m.pageCount, lang).toBe(1);
      expect(m.diagnostics, lang).toEqual([]);
      expect(m.hasOverflow, lang).toBe(false);
      const pdf = await renderPdfToBytes(tree, cfg);
      expect(String.fromCharCode(...pdf.subarray(0, 5)), lang).toBe('%PDF-');
      // 2 unique PNGs (bar reused via alias + donut) — each RGBA PNG creates 2 Image XObjects (image + SMask) = 4 total
      expect(countPdfImageXObjects(pdf), lang).toBeLessThanOrEqual(4);
      expect(countPdfImageXObjects(pdf), lang).toBeGreaterThanOrEqual(2);
    }
  });

  it.skipIf(inBrowser)('guide example 42 falls back cleanly to 1-page placeholder with 0 diagnostics in Node', async () => {
    const variant = { format: 'a4' as const, unit: 'pt' as const, orientation: 'portrait' as const };
    for (const lang of ['en', 'ko'] as const) {
      const tree = await guide42.build(variant, lang);
      const cfg = { ...RAW, ...guide42.config, webFonts: false as const, onOverflow: () => {} };
      const m = await measurePdf(tree, cfg);
      expect(m.pageCount, lang).toBe(1);
      expect(m.diagnostics, lang).toEqual([]);
      expect(m.hasOverflow, lang).toBe(false);
      const pdf = await renderPdfToBytes(tree, cfg);
      expect(String.fromCharCode(...pdf.subarray(0, 5)), lang).toBe('%PDF-');
      expect(countPdfImageXObjects(pdf), lang).toBe(0);
    }
  });
});
