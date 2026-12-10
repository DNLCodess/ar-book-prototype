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
      <p>Tap Start, then point your camera at one of the sample pages to bring it to life.</p>
      <button className={styles.primary} onClick={onStart} disabled={disabled}>
        Start
      </button>
      <p className={styles.note}>Your browser will ask for camera access.</p>
      {error && <p className={styles.error}>{error}</p>}
    </section>
  );
}
