/** 브라우저 단위 테스트에서 테스트 파일의 node:path를 대신한다(pathe: 같은 API의 순수 JS 구현). */
import * as p from 'pathe';

export const { join, resolve, dirname, basename, extname, relative, normalize, isAbsolute, sep } = p;
export default p;
