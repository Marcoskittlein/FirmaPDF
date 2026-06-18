/**
 * Processes an image Data URL to make its off-white backgrounds transparent.
 * Useful for signatures written on standard paper with ambient shadow issues.
 */
export function removeImageBackground(
  srcBase64: string,
  thresholdPercent: number // 0 to 100
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(srcBase64);
        return;
      }
      ctx.drawImage(img, 0, 0);
      
      try {
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imgData.data;
        
        // Threshold: 100% threshold means remove nothing, 0% means remove everything.
        // Brightness goes from 0 (black) to 255 (pure white).
        // Standard paper white is around 200-255.
        // We calculate a brightness threshold limit (anything ABOVE goes transparent).
        // e.g. at 20% background removal slider, threshold is 255 - (20/100 * 255)
        const cutoff = 255 - (thresholdPercent / 100) * 200; // Limit range to prevent eating dark ink too easily

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          
          // Relative luminance formula
          const brightness = 0.2126 * r + 0.7152 * g + 0.0722 * b;

          if (brightness > cutoff) {
            // Determine smooth fade out gradient
            const diff = brightness - cutoff;
            const alphaFactor = Math.max(0, 1 - diff / (255 - cutoff));
            data[i + 3] = Math.floor(data[i + 3] * alphaFactor);
          }
        }
        
        ctx.putImageData(imgData, 0, 0);
        resolve(canvas.toDataURL("image/png"));
      } catch (e) {
        // If canvas security gets triggered or context fails, return original base64
        resolve(srcBase64);
      }
    };
    img.onerror = () => {
      resolve(srcBase64);
    };
    img.src = srcBase64;
  });
}
