/**
 * samples — 실제 문서 양식 11종을 behavon-jspdfex로 재현한 예제 모음 (내용·이미지는 전부 새로 만든 가상 자료)
 *
 *  01 상표 사용 지침 (1p)            07 의료 확인서 서식 (Letter 4p, AcroForm)
 *  02 권리 안내 포스터 (Letter 2p)    08 권리 안내 포스터 (11×17 1p)
 *  03 연구 브리프 (표지 아트워크 + 다수 쪽)  09 미니멀 인보이스 (1p)
 *  04 공급망 윤리 성명서 (2p)         10 레시피 카드 (2p, 생성 PNG 사진)
 *  05 100점 신원 확인 체크리스트 (1p, AcroForm)  11 이력서 (1p, 생성 PNG 아바타)
 *  06 입법조사 현황보고 (표지·문서정보·목차·본문)
 */
import s01 from './s01-trademark-guidelines';
import s02 from './s02-rights-poster';
import s03 from './s03-research-brief';
import s04 from './s04-ethics-statement';
import s05 from './s05-id-checklist';
import s06 from './s06-legislative-report';
import s07 from './s07-medical-certification-form';
import s08 from './s08-tabloid-poster';
import s09 from './s09-minimal-invoice';
import s10 from './s10-recipe-card';
import s11 from './s11-resume';
import type { FeatureExample } from '../features/types';

export const sampleExamples: FeatureExample[] = [s01, s02, s03, s04, s05, s06, s07, s08, s09, s10, s11];
