'use client';
import { pilotTerrain } from '@/lib/geo/pilot';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { useBasin } from './provider';
import { DEFAULT } from '@/engine/model';
import type { GeographicTerrain } from '@/lib/geo/contracts';

export function LibraryStudy({ geographic }: { geographic: GeographicTerrain }) {
  const { setScenario, setRun } = useBasin();
  return (
    <>
      <Link
        className="button"
        href="/lab"
        onClick={() => {
          const g = pilotTerrain(480);
          setScenario({
            ...DEFAULT,
            name: g.name,
            geographic: g,
            cellSize: g.cellSize,
            size: g.size,
          });
          setRun(null);
        }}
      >
        Explore 1 m source terrain ↗
      </Link>
      <Link
        className="button primary"
        href="/study"
        onClick={() => {
          setScenario({
            ...DEFAULT,
            name: 'Barbara Bush Branch Library',
            size: geographic.size,
            cellSize: geographic.cellSize,
            geographic,
          });
          setRun(null);
        }}
      >
        Reproduce the library study <ArrowUpRight size={15} />
      </Link>
    </>
  );
}
