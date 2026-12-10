'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import StartScreen from '@/components/StartScreen';
import type { ARStatus } from '@/lib/status';
import styles from './page.module.css';

const ARView = dynamic(() => import('@/components/ARView'), { ssr: false });

export default function Home() {
  const [mode, setMode] = useState<'idle' | 'running'>('idle');
  const [status, setStatus] = useState<ARStatus>('starting');

  return (
    <main className={styles.main}>
      {mode === 'idle' ? (
        <StartScreen onStart={() => setMode('running')} />
      ) : (
        <>
          <ARView onStatus={setStatus} />
          <div style={{ position: 'absolute', bottom: 24, left: 16, right: 16, textAlign: 'center' }}>{status}</div>
        </>
      )}
    </main>
  );
}
