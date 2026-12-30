'use client';
import { useRef, useEffect, useState } from 'react';
import type { Scenario, Run } from '@/engine/model';

export function useSimulation() {
  const task = useRef<Worker | null>(null);
  const [busy, setBusy] = useState(false);
  const [execution, setExecution] = useState<{ runtime: number; executedAt: string }>();
  useEffect(() => () => task.current?.terminate(), []);
  function cancel() {
    task.current?.terminate();
    task.current = null;
    setBusy(false);
  }
  function calculate(
    inputs: Scenario[],
    success: (runs: Run[]) => void,
    fail: (message: string) => void,
  ) {
    cancel();
    try {
      const worker = new Worker(new URL('../workers/simulation.ts', import.meta.url));
      task.current = worker;
      setBusy(true);
      worker.onmessage = ({ data }) => {
        if (task.current !== worker) return;
        cancel();
        if (data.error) return fail(data.error);
        setExecution({ runtime: data.runtime, executedAt: data.executedAt });
        success(data.runs);
      };
      worker.onerror = () => {
        if (task.current === worker) {
          cancel();
          fail('Calculation stopped. Retry with a shorter storm.');
        }
      };
      worker.postMessage(inputs);
    } catch (e) {
      cancel();
      fail((e as Error).message);
    }
  }
  return { calculate, cancel, busy, execution };
}
