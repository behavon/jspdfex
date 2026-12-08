/** @jsxImportSource react */
/**
 * Entry point. The code that creates the behavon instance is the code that ends it:
 * the screen is unmounted first, then the instance is disposed (a disposed instance cannot be read).
 */
import { createRoot } from 'react-dom/client';
import Behavon from 'behavon';
import { Playground } from './model';
import { App } from './App';

const playground = Behavon.createModel(Playground, undefined);
const root = createRoot(document.getElementById('root')!);
root.render(<App model={playground} subscribe={Behavon.subscribe(playground.view)} read={Behavon.getSnapshot(playground.view)} />);

window.addEventListener(
  'pagehide',
  () => {
    root.unmount();
    playground.dispose();
  },
  { once: true },
);
