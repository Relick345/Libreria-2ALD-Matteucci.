// Decoder EAN-13 (chunk a parte: si scarica solo aprendo lo scanner).
// Import mirati: il pacchetto intero pesa oltre 400 KB.
import BinaryBitmap from '@zxing/library/esm/core/BinaryBitmap';
import DecodeHintType from '@zxing/library/esm/core/DecodeHintType';
import HybridBinarizer from '@zxing/library/esm/core/common/HybridBinarizer';
import EAN13Reader from '@zxing/library/esm/core/oned/EAN13Reader';
import { HTMLCanvasElementLuminanceSource } from '@zxing/library/esm/browser/HTMLCanvasElementLuminanceSource';

const MAX_WIDTH = 960;

export function createIsbnDecoder() {
  const hints = new Map([[DecodeHintType.TRY_HARDER, true]]);
  const reader = new EAN13Reader();
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  /** Testo del codice nel fotogramma corrente, '' se non c'e'. */
  return function decode(video) {
    const { videoWidth: w, videoHeight: h } = video;
    if (!w || !h) return '';
    // Solo la fascia centrale, dove sta il riquadro: meno lavoro per la CPU.
    const cropH = Math.round(h * 0.5);
    const scale = Math.min(1, MAX_WIDTH / w);
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(cropH * scale);
    ctx.drawImage(video, 0, (h - cropH) / 2, w, cropH, 0, 0, canvas.width, canvas.height);
    try {
      const bitmap = new BinaryBitmap(new HybridBinarizer(new HTMLCanvasElementLuminanceSource(canvas)));
      return reader.decode(bitmap, hints).getText();
    } catch {
      return '';
    }
  };
}
