'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useState } from 'react';
import StartScreen from '@/components/StartScreen';
import Overlay from '@/components/Overlay';
import { loadManifest, type Manifest } from '@/lib/manifest';
import { createPageAudio, unlockAudio } from '@/lib/audio';
import type { ARStatus } from '@/lib/status';
import styles from './page.module.css';

const ARView = dynamic(() => import('@/components/ARView'), { ssr: false });

export default function Home() {
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [manifestError, setManifestError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<ARStatus>('starting');
  const [attempt, setAttempt] = useState(0);
  const [audio, setAudio] = useState<Map<number, HTMLAudioElement> | null>(null);

  useEffect(() => {
    loadManifest().then(setManifest, (e: Error) => setManifestError(e.message));
  }, []);

  const start = () => {
    if (!manifest) return;
    // Must run synchronously inside the tap so iOS Safari allows these elements to play later.
    const clips = audio ?? createPageAudio(manifest.pages);
    void unlockAudio(clips.values());
    setAudio(clips);
    setRunning(true);
  };

  // A full reload is the only reliable recovery on iOS Safari, where a denied camera permission
  // sticks for the page's lifetime. The user taps Start again (which also re-unlocks audio).
  const retry = useCallback(() => window.location.reload(), []);

  // MindAR fixes its tracking input size at start, so rotating the phone breaks alignment.
  // Restart AR cleanly whenever the orientation flips.
  useEffect(() => {
    if (!running) return;
    const mq = window.matchMedia('(orientation: portrait)');
    const restart = () => {
      setStatus('starting');
      setAttempt((n) => n + 1);
    };
    mq.addEventListener('change', restart);
    return () => mq.removeEventListener('change', restart);
  }, [running]);

  return (
    <main className={styles.main}>
      {!running || !manifest || !audio ? (
        <StartScreen onStart={start} disabled={!manifest} error={manifestError} />
      ) : (
        <>
          <ARView key={attempt} manifest={manifest} audio={audio} onStatus={setStatus} />
          <Overlay status={status} onRetry={retry} />
        </>
      )}
    </main>
  );
}
