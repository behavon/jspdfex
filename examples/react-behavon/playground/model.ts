/**
 * React playground — the behavon layer.
 *
 * One Model holds everything the screen can change (example, language, paper, theme, flags, pages) and
 * one Future renders the PDF. `concurrency: 'latest'` means a new selection cancels the result of the
 * render that is still running, so the preview never shows a stale PDF. React reads the published `view`
 * snapshot with useSyncExternalStore and calls the exported Signals; it holds no state of its own.
 *
 * behavon-jspdfex is used only inside the Future: build(variant, lang) → renderPdf(tree, config).
 */
import Behavon, { type FutureSnapshot, type Model, type ModelInstance, type Signal, type SnapshotRootId } from 'behavon';
import {
  renderPdf,
  downloadPdf,
  fontManager,
  cleanTheme,
  reportTheme,
  compactTheme,
  type RenderPdfConfig,
  type LayoutDiagnostic,
  type PageRangeSpec,
  type PdfTheme,
} from 'behavon-jspdfex';
import { examples, paperConfig, DEFAULT_LANG, type PaperVariant, type Lang } from '../../features/index';

export type ThemeName = 'clean' | 'report' | 'compact';
export const FLAG_NAMES = ['section', 'slot', 'leaf', 'print-guide', 'overflow'] as const;

export interface Selection {
  exampleId: string;
  lang: Lang;
  format: PaperVariant['format'];
  unit: PaperVariant['unit'];
  orientation: PaperVariant['orientation'];
  theme: ThemeName;
  flags: readonly string[];
  /** Page ranges as typed, e.g. "1, 2-3, 4+". Empty means all pages. */
  pages: string;
}

export interface RenderResult {
  /** The selection this PDF was rendered for. The view reports `pending` while it differs from the current one. */
  selection: Selection;
  blob: Blob;
  /** Object URL of `blob`, for the preview iframe. Revoked when a newer result replaces it. */
  url: string;
  pageCount: number;
  diagnostics: LayoutDiagnostic[];
  elapsedMs: number;
  fonts: readonly string[];
}

export type AsyncState<T> =
  | { status: 'idle' }
  | { status: 'pending' }
  | { status: 'fulfilled'; value: T }
  | { status: 'rejected'; reason: string };

export interface PlaygroundView {
  selection: Selection;
  render: AsyncState<RenderResult>;
}

export interface PlaygroundPort {
  view: SnapshotRootId<PlaygroundView>;
  select: Signal<[patch: Partial<Selection>]>;
  toggleFlag: Signal<[flag: string]>;
  download: Signal;
}

export type PlaygroundInstance = ModelInstance<undefined, PlaygroundView, PlaygroundPort>;

const port = Behavon.createPort<PlaygroundPort>({
  view: Behavon.SnapshotType(),
  select: Behavon.SignalType(),
  toggleFlag: Behavon.SignalType(),
  download: Behavon.SignalType(),
});

const THEMES: Record<ThemeName, PdfTheme> = { clean: cleanTheme, report: reportTheme, compact: compactTheme };

export const INITIAL_SELECTION: Selection = {
  exampleId: examples[0]!.id,
  lang: DEFAULT_LANG,
  format: 'a4',
  unit: 'pt',
  orientation: 'portrait',
  theme: 'clean',
  flags: [],
  pages: '',
};

function parsePages(text: string): PageRangeSpec[] | undefined {
  const parts = text.split(',').map((s) => s.trim()).filter(Boolean);
  if (parts.length === 0) return undefined;
  return parts.map((p) => (/^\d+$/.test(p) ? Number(p) : (p as PageRangeSpec)));
}

/** Turns a selection into what behavon-jspdfex needs: the example, its paper variant and the render config. */
export function resolveSelection(sel: Selection) {
  const ex = examples.find((e) => e.id === sel.exampleId) ?? examples[0]!;
  const variant: PaperVariant = { format: sel.format, unit: sel.unit, orientation: sel.orientation };
  const pages = parsePages(sel.pages);
  const config: RenderPdfConfig = {
    ...ex.config,
    paper: paperConfig(variant),
    theme: THEMES[sel.theme],
    flags: [...sel.flags],
    ...(pages ? { pages } : {}),
    // Diagnostics are shown in the panel, not in the console.
    onOverflow: () => {},
  };
  return { ex, variant, config };
}

/** A failed render remembers its selection for the same reason as RenderResult. */
class RenderFailure extends Error {
  constructor(
    readonly selection: Selection,
    cause: unknown,
  ) {
    super(cause instanceof Error ? cause.message : String(cause));
  }
}

/**
 * The Future's snapshot, as the screen should see it. Right after a selection change the snapshot still
 * holds the previous result for one evaluation (the Future starts in an effect); that moment is reported as
 * `pending` so the view never pairs a selection with a PDF rendered for another one.
 */
function toState(snap: FutureSnapshot<RenderResult>, selection: Selection): AsyncState<RenderResult> {
  if (snap.status === 'fulfilled') {
    return snap.value.selection === selection ? snap : { status: 'pending' };
  }
  if (snap.status === 'rejected') {
    if (snap.reason instanceof RenderFailure && snap.reason.selection !== selection) return { status: 'pending' };
    return { status: 'rejected', reason: snap.reason instanceof Error ? snap.reason.message : String(snap.reason) };
  }
  return snap;
}

export const Playground: Model<undefined, PlaygroundView, PlaygroundPort> = () => {
  const viewId = Behavon.useExport(port, 'view');
  const [selection, setSelection] = Behavon.useState<Selection>(INITIAL_SELECTION);

  // 'latest': when the selection changes while a render is running, that run is cancelled
  // (its signal turns on and its result is dropped) and the new one starts.
  const render = Behavon.useFuture(async (sel: Selection, { signal }) => {
    const { ex, variant, config } = resolveSelection(sel);
    const t0 = performance.now();
    try {
      const tree = await ex.build(variant, sel.lang);
      if (signal.aborted) throw new Error('superseded');
      const { blob, pageCount, diagnostics } = await renderPdf(tree, config);
      if (signal.aborted) throw new Error('superseded');
      const result: RenderResult = {
        selection: sel,
        blob,
        url: URL.createObjectURL(blob),
        pageCount,
        diagnostics,
        elapsedMs: performance.now() - t0,
        fonts: [...fontManager.loadedKeys],
      };
      return result;
    } catch (err) {
      throw new RenderFailure(sel, err);
    }
  }, { concurrency: 'latest' });

  // Every selection change starts a render. The promise of a superseded run rejects with
  // FutureCancellationError; the screen reads the outcome from the snapshot instead.
  Behavon.useEffect(() => {
    render.start(selection).catch(() => {});
  }, [selection, render]);

  const renderSnap = render.snapshot();

  // Free the previous preview URL once a newer result has replaced it.
  const url = renderSnap.status === 'fulfilled' ? renderSnap.value.url : null;
  Behavon.useEffect(() => {
    if (url === null) return;
    return () => URL.revokeObjectURL(url);
  }, [url]);

  const view = Behavon.useMemo<PlaygroundView>(() => ({ selection, render: toState(renderSnap, selection) }), [selection, renderSnap]);
  const [, publish] = Behavon.useSnapshot(viewId);
  Behavon.useEffect(() => publish(view), [view, publish]);

  const select = Behavon.useCallback((patch: Partial<Selection>) => setSelection((s) => ({ ...s, ...patch })), [setSelection]);
  Behavon.useSignal(port, 'select', select);
  Behavon.useExport(port, 'select');

  const toggleFlag = Behavon.useCallback(
    (flag: string) =>
      setSelection((s) => ({ ...s, flags: s.flags.includes(flag) ? s.flags.filter((f) => f !== flag) : [...s.flags, flag] })),
    [setSelection],
  );
  Behavon.useSignal(port, 'toggleFlag', toggleFlag);
  Behavon.useExport(port, 'toggleFlag');

  const download = Behavon.useCallback(() => {
    const { ex, variant, config } = resolveSelection(selection);
    Promise.resolve(ex.build(variant, selection.lang))
      .then((tree) => downloadPdf(tree, `${ex.id}.${selection.lang}.pdf`, config))
      .catch((err: unknown) => console.error(err));
  }, [selection]);
  Behavon.useSignal(port, 'download', download);
  Behavon.useExport(port, 'download');

  return view;
};
