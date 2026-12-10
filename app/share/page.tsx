'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import styles from './share.module.css';

const TARGETS = [
  { src: '/targets/src/raccoon.png', label: 'Page 1: raccoon (figure, tap to spin)' },
  { src: '/targets/src/bear.png', label: 'Page 2: bear (fox, tap to run)' },
];

export default function SharePage() {
  const [url, setUrl] = useState('');
  const [qr, setQr] = useState('');

  useEffect(() => {
    const appUrl = window.location.origin + '/';
    QRCode.toDataURL(appUrl, { width: 360, margin: 1 }).then((data) => {
      setUrl(appUrl);
      setQr(data);
    });
  }, []);

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <h1>AR Book Prototype: try it</h1>
        <div className={styles.qr}>
          {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL */}
          {qr && <img src={qr} alt="QR code for the demo link" />}
          <div>
            <p>Scan with your phone camera, tap Start, then point it at one of the pages below.</p>
            <p className={styles.url}>{url}</p>
          </div>
        </div>
        <p className={styles.noPrint}>
          Show these pages on this screen, or print this page (each target prints on its own sheet). Sample targets only.
        </p>
        {TARGETS.map((t) => (
          <figure key={t.src} className={styles.target}>
            <figcaption>{t.label}</figcaption>
            {/* eslint-disable-next-line @next/next/no-img-element -- full-resolution target, no resizing wanted */}
            <img src={t.src} alt={t.label} />
          </figure>
        ))}
      </div>
    </div>
  );
}
