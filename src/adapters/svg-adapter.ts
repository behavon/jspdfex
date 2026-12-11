/**
 * SVG 래스터 어댑터 인터페이스와 16MB 바이트 상한 LRU 캐시.
 * 레거시 이슈(U4): 무제한 전역 `svgImageCache` 누적 → 바이트 상한 LRU로 교체.
 */

export interface SvgRasterRequest {
  svg: string;
  /** 출력 폭 (Virtual px) */
  widthPx: number;
  /** 출력 높이 (Virtual px) */
  heightPx: number;
  /** 래스터 해상도 배율 (기본 2) */
  pixelRatio: number;
}

export interface SvgAdapter {
  /** SVG 마크업을 PNG 바이트로 래스터화한다. */
  rasterize(request: SvgRasterRequest): Promise<Uint8Array>;
  /** 세션 종료 시 내부 캔버스 등을 0×0으로 되돌려 메모리를 반환한다. */
  reset(): void;
}

/** src/pdfex.ts hashString 계승 (32bit 문자열 해시, base36) */
export function hashString(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return (hash >>> 0).toString(36);
}

/**
 * 래스터 결과 캐시 키. 해시만 쓰면 다른 SVG가 같은 키를 받을 수 있으므로(BUG-027: `Aa`와 `BB`는 31배수 해시가 같다)
 * 원문 전체를 키에 넣어 원문이 같을 때만 같은 키가 되게 한다.
 */
export function svgCacheKey(svg: string, widthPx: number, heightPx: number, pixelRatio: number): string {
  return `${widthPx}x${heightPx}@${pixelRatio}:${svg}`;
}

function entryBytes(key: string, value: Uint8Array): number {
  return key.length * 2 + value.byteLength;
}

/**
 * 바이트 총량 상한 LRU 캐시. 상한을 넘으면 가장 오래 쓰이지 않은 항목부터 버린다.
 * 키에 SVG 원문이 들어가므로 키 문자열도 UTF-16 2바이트/글자로 총량에 센다.
 */
export class ByteLruCache {
  private readonly map = new Map<string, Uint8Array>();
  private bytes = 0;

  constructor(readonly maxBytes: number = 16 * 1024 * 1024) {}

  get size(): number {
    return this.bytes;
  }

  get count(): number {
    return this.map.size;
  }

  get(key: string): Uint8Array | undefined {
    const value = this.map.get(key);
    if (value === undefined) return undefined;
    // 최근 사용으로 갱신
    this.map.delete(key);
    this.map.set(key, value);
    return value;
  }

  set(key: string, value: Uint8Array): void {
    if (entryBytes(key, value) > this.maxBytes) return;
    const prev = this.map.get(key);
    if (prev) {
      this.bytes -= entryBytes(key, prev);
      this.map.delete(key);
    }
    this.map.set(key, value);
    this.bytes += entryBytes(key, value);
    while (this.bytes > this.maxBytes) {
      const oldest = this.map.keys().next();
      if (oldest.done) break;
      const evicted = this.map.get(oldest.value) as Uint8Array;
      this.bytes -= entryBytes(oldest.value, evicted);
      this.map.delete(oldest.value);
    }
  }

  clear(): void {
    this.map.clear();
    this.bytes = 0;
  }
}
