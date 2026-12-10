'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import StartScreen from '@/components/StartScreen';
import { loadManifest, type Manifest } from '@/lib/manifest';
import type { ARStatus } from '@/lib/status';
import styles from './page.module.css';

const ARView = dynamic(() => import('@/components/ARView'), { ssr: false });

export default function Home() {
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [manifestError, setManifestError] = useState<string | null>(null);
  const [mode, setMode] = useState<'idle' | 'running'>('idle');
  const [status, setStatus] = useState<ARStatus>('starting');

  useEffect(() => {
    loadManifest().then(setManifest, (e: Error) => setManifestError(e.message));
  }, []);

  return (
    <main className={styles.main}>
      {mode === 'idle' || !manifest ? (
        <StartScreen onStart={() => setMode('running')} disabled={!manifest} error={manifestError} />
      ) : (
        <>
          <ARView manifest={manifest} onStatus={setStatus} />
          <div data-status={status} style={{ position: 'absolute', bottom: 24, left: 16, right: 16, textAlign: 'center' }}>
            {status}
          </div>
        </>
      )}
    </main>
  );
}
