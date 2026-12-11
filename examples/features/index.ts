import example01 from './01-coords-grid-and-zbox';
import example02 from './02-typography-richtext-webfonts';
import example03 from './03-dynamic-tables-microcharts';
import example04 from './04-page-flow-bookmarks-stamping';
import example05 from './05-hybrid-svg-and-charts';
import { tableSpanExamples } from './06-table-header-spans';
import showcaseA from '../showcases/saas-executive-report/index';
import { invoiceExamples } from '../showcases/enterprise-invoice-statement/index';
import showcaseC from '../showcases/memory-stress-and-worker-bench/index';
import { sampleExamples } from '../samples/index';
import { guideExamples } from '../guide/index';
import type { FeatureExample } from './types';

export const examples: FeatureExample[] = [...guideExamples, example01, example02, example03, example04, example05, ...tableSpanExamples, showcaseA, ...invoiceExamples, showcaseC, ...sampleExamples];
export type { FeatureExample, PaperVariant, Lang, Localized } from './types';
export { paperConfig, DEFAULT_LANG } from './types';
