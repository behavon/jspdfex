/**
 * Vitest CLI를 디스크상의 정식 경로(드라이브 문자 대문자)로 시작한다.
 *
 * Windows에서 작업 폴더가 소문자 드라이브(c:/...)이면 npm이 node_modules/vitest/vitest.mjs를
 * c:/... 경로로 띄운다. Vite는 프로젝트 root를 C:/...로 정규화하므로, Vitest 5.1.2는 자기 런타임을
 * file:///c:/... 와 file:///C:/... 두 벌로 불러온다. 테스트 파일의 describe/afterEach가 runner가
 * 설정되지 않은 쪽에 등록되어 모든 파일이 수집 단계에서 실패한다
 * ("Cannot read properties of undefined (reading 'config')", "Vitest failed to find the current suite").
 * 원인: vitest getCachedVitestImport가 root 대소문자로 경로를 다시 만든다 (vitest-dev/vitest#11872).
 * realpathSync.native는 디스크상의 대소문자(C:/...)를 돌려주므로 두 벌이 한 벌로 합쳐진다.
 */
import { realpathSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const cli = realpathSync.native(fileURLToPath(new URL('../node_modules/vitest/vitest.mjs', import.meta.url)));
await import(pathToFileURL(cli).href);
