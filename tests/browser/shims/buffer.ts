/**
 * 브라우저 단위 테스트에서 테스트 파일이 쓰는 Node Buffer의 일부(from·equals·toString·readUInt16BE·subarray)를 대신한다.
 * 라이브러리(src/)는 Buffer를 쓰지 않는다(tests/browser/run.mjs가 실행 전에 확인한다).
 */
class TestBuffer extends Uint8Array {
  static override from(x: unknown, enc?: unknown): TestBuffer {
    if (typeof x === 'string') {
      if (enc === 'base64') {
        const bin = atob(x);
        const b = new TestBuffer(bin.length);
        for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
        return b;
      }
      const u = new TextEncoder().encode(x);
      const b = new TestBuffer(u.length);
      b.set(u);
      return b;
    }
    const src = x instanceof Uint8Array ? x : new Uint8Array(x as ArrayLike<number>);
    const b = new TestBuffer(src.length);
    b.set(src);
    return b;
  }
  equals(o: Uint8Array): boolean {
    if (o.length !== this.length) return false;
    for (let i = 0; i < this.length; i++) if (this[i] !== o[i]) return false;
    return true;
  }
  readUInt16BE(off: number): number {
    return (this[off]! << 8) | this[off + 1]!;
  }
  override toString(enc?: string): string {
    if (enc === 'base64') {
      let s = '';
      for (let i = 0; i < this.length; i++) s += String.fromCharCode(this[i]!);
      return btoa(s);
    }
    return new TextDecoder().decode(this);
  }
}

(globalThis as unknown as { Buffer: typeof TestBuffer }).Buffer = TestBuffer;
export {};
