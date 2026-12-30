import { simulate, type Scenario } from '../engine/model';
self.onmessage = ({ data }: MessageEvent<Scenario[]>) => {
  try {
    const start = performance.now();
    const runs = data.map(simulate);
    self.postMessage({
      runs,
      runtime: performance.now() - start,
      executedAt: new Date().toISOString(),
    });
  } catch (e) {
    self.postMessage({ error: (e as Error).message });
  }
};
