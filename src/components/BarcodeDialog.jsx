import { useEffect, useRef, useState } from 'react';
import { Dialog, Message } from './UI.jsx';

export const barcodeSupported = () => Boolean(window.BarcodeDetector && navigator.mediaDevices?.getUserMedia);

export default function BarcodeDialog({ onCode, close }) {
  const video = useRef(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let stream;
    let timeout;
    let stopped = false;
    async function scan(detector) {
      if (stopped) return;
      try {
        const [code] = await detector.detect(video.current);
        if (stopped) return;
        if (code?.rawValue) {
          onCode(code.rawValue);
          close();
          return;
        }
        timeout = setTimeout(() => scan(detector), 250);
      } catch {
        if (!stopped) setError('The camera could not read barcodes. Enter the code manually.');
      }
    }
    async function start() {
      try {
        const detector = new window.BarcodeDetector();
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } });
        if (stopped) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        video.current.srcObject = stream;
        await video.current.play();
        scan(detector);
      } catch {
        if (!stopped) setError('Could not open the camera. Enter the code manually.');
      }
    }
    start();
    return () => {
      stopped = true;
      clearTimeout(timeout);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [close, onCode]);
  return <Dialog title="Scan a barcode" description="Hold the barcode inside the camera frame." close={close}>
    <video ref={video} className="scanner-video" muted playsInline aria-label="Barcode camera preview" />
    <Message>{error}</Message>
  </Dialog>;
}
