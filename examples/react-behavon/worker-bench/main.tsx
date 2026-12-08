/** @jsxImportSource react */
/**
 * Entry point. The code that creates the behavon instance is the code that ends it:
 * the screen is unmounted first, then the instance is disposed, which aborts the Worker resource.
 */
import { createRoot } from 'react-dom/client';
import Behavon from 'behavon';
import { Bench } from './model';
import { App } from './App';

const bench = Behavon.createModel(Bench, undefined);
const root = createRoot(document.getElementById('root')!);
root.render(<App model={bench} subscribe={Behavon.subscribe(bench.view)} read={Behavon.getSnapshot(bench.view)} />);

window.addEventListener(
  'pagehide',
  () => {
    root.unmount();
    bench.dispose();
  },
  { once: true },
);
