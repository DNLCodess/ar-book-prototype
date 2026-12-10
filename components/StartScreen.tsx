import Link from 'next/link';
import styles from '@/app/page.module.css';

interface Props {
  onStart: () => void;
  disabled?: boolean;
  error?: string | null;
}

export default function StartScreen({ onStart, disabled, error }: Props) {
  return (
    <section className={styles.start}>
      <h1>AR Book Prototype</h1>
      <p>Tap Start, then point your camera at one of the sample pages to bring it to life. Tap the model to play.</p>
      <button className={styles.primary} onClick={onStart} disabled={disabled}>
        Start
      </button>
      <p className={styles.note}>Your browser will ask for camera access.</p>
      <p className={styles.note}>
        No pages to hand? <Link href="/share">Open the sample pages</Link> on another screen or print them.
      </p>
      {error && <p className={styles.error}>{error}</p>}
      <p className={styles.credits}>
        Models: &ldquo;Rigged Figure&rdquo; &copy; Cesium (CC-BY 4.0); &ldquo;Fox&rdquo; by PixelMannen (CC0), rigging &amp;
        animation by tomkranis, glTF by @AsoboStudio &amp; @scurest (CC-BY 4.0). Targets from mind-ar-js (MIT).
      </p>
    </section>
  );
}
