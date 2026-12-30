'use client';
import { useRef, useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';

export type Species = 'whale' | 'manta' | 'whaleshark' | 'angler';
export function SeaWindow({ species }: { species: Species }) {
  const host = useRef<HTMLDivElement>(null);
  const [paused, pause] = useState(false);
  const [ready, setReady] = useState(false);
  const motion = useRef(false);
  useEffect(() => {
    motion.current = paused;
  }, [paused]);
  useEffect(() => {
    const node = host.current;
    if (!node) return;
    let disposed = false,
      dispose: (() => void) | undefined;
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const stop = () => {
      dispose?.();
      dispose = undefined;
      setReady(false);
    };
    const load = async () => {
      if (media.matches) {
        stop();
        return;
      }
      try {
        const { createOcean } = await import('./sea-renderer');
        if (disposed || media.matches || dispose) return;
        dispose = createOcean(
          node,
          species,
          () => motion.current,
          () => setReady(true),
        );
      } catch {
        stop();
      }
    };
    void load();
    media.addEventListener('change', load);
    return () => {
      disposed = true;
      dispose?.();
      media.removeEventListener('change', load);
    };
  }, [species]);
  return (
    <>
      <div className="sea-window" aria-hidden ref={host} />
      {ready && (
        <button
          className="sea-motion"
          aria-label={paused ? 'Resume ocean animation' : 'Pause ocean animation'}
          onClick={() => pause(!paused)}
        >
          {paused ? <Play size={15} /> : <Pause size={15} />}
        </button>
      )}
    </>
  );
}
