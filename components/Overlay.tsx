import { needsRetry, statusMessage, type ARStatus } from '@/lib/status';
import styles from '@/app/page.module.css';

interface Props {
  status: ARStatus;
  onRetry: () => void;
}

export default function Overlay({ status, onRetry }: Props) {
  const message = statusMessage(status);
  if (!message) return null;
  return (
    <div className={styles.banner} data-status={status} role="status" aria-live="polite">
      <p>{message}</p>
      {needsRetry(status) && (
        <button className={styles.primary} onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}
