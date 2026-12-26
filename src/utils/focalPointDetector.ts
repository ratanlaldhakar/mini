/**
 * Smart Client-Side Focal Point and Face Detector Heuristic
 * Analyzes image pixels in a canvas to find skin-tone clusters (faces)
 * and high-contrast edges (salient features) to determine the best crop center.
 */

export interface FocalPoint {
  x: number;
  y: number;
}

export function detectFocalPoint(imageUrl: string): Promise<FocalPoint> {
  return new Promise((resolve) => {
    if (!imageUrl) {
      resolve({ x: 50, y: 50 });
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';

    // Append cache-buster to prevent cached tainted canvas errors
    const separator = imageUrl.includes('?') ? '&' : '?';
    img.src = `${imageUrl}${separator}focal-bust=${Date.now()}`;

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const size = 80; // Small grid for high performance (6400 pixels to scan)
        canvas.width = size;
        canvas.height = size;
        
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ x: 50, y: 50 });
          return;
        }

        ctx.drawImage(img, 0, 0, size, size);
        const imgData = ctx.getImageData(0, 0, size, size);
        const data = imgData.data;

        let totalWeight = 0;
        let sumX = 0;
        let sumY = 0;

        const isPortrait = img.naturalHeight > img.naturalWidth;

        // Step 1: Scan pixels for skin tone & local contrast
        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            const idx = (y * size + x) * 4;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];

            // 1. Skin Tone Classifier (RGB Space)
            const max = Math.max(r, g, b);
            const min = Math.min(r, g, b);
            const isSkin = 
              r > 95 && g > 40 && b > 20 && 
              (max - min) > 15 && 
              Math.abs(r - g) > 15 && 
              r > g && r > b;

            // 2. Edge / Contrast Score (horizontal/vertical gradient difference)
            let edgeScore = 0;
            if (x < size - 1 && y < size - 1) {
              const rightIdx = idx + 4;
              const bottomIdx = idx + size * 4;
              
              // Simple grayscale conversion for contrast evaluation
              const luma = 0.299 * r + 0.587 * g + 0.114 * b;
              const rightLuma = 0.299 * data[rightIdx] + 0.587 * data[rightIdx + 1] + 0.114 * data[rightIdx + 2];
              const bottomLuma = 0.299 * data[bottomIdx] + 0.587 * data[bottomIdx + 1] + 0.114 * data[bottomIdx + 2];
              
              edgeScore = Math.abs(luma - rightLuma) + Math.abs(luma - bottomLuma);
            }

            // Weight calculation: skin pixels get heavy weight (faces)
            const weight = (isSkin ? 20 : 0) + (edgeScore > 30 ? 1 : 0);

            if (weight > 0) {
              sumX += x * weight;
              sumY += y * weight;
              totalWeight += weight;
            }
          }
        }

        // Default to center if no salient weight found
        if (totalWeight === 0) {
          resolve({ x: 50, y: isPortrait ? 35 : 50 });
          return;
        }

        let focalX = (sumX / totalWeight / size) * 100;
        let focalY = (sumY / totalWeight / size) * 100;

        // If a face is detected near the edge, automatically reposition the image (shift focus inward) to keep it visible
        const safeEdgeMarginX = 22; // 22% safe margin to keep face from getting clipped at left/right edges
        const safeEdgeMarginY = 22; // 22% safe margin to keep face from getting clipped at top/bottom edges

        // Apply strict heuristics for portrait photos (prioritize face/upper body)
        if (isPortrait) {
          // Constrain Y position to the upper 20% to 48% to avoid focus drifting to mid/lower body
          focalY = Math.max(20, Math.min(48, focalY));
          // Keep horizontal focus within safe margin unless user manually overrides
          focalX = Math.max(safeEdgeMarginX, Math.min(100 - safeEdgeMarginX, focalX));
        } else {
          // Landscape/Square constraints: keep focus inside safe margin to ensure face visibility
          focalX = Math.max(safeEdgeMarginX, Math.min(100 - safeEdgeMarginX, focalX));
          focalY = Math.max(safeEdgeMarginY, Math.min(100 - safeEdgeMarginY, focalY));
        }

        resolve({ 
          x: Math.round(focalX), 
          y: Math.round(focalY) 
        });

      } catch (err) {
        console.error('Focal point detection failed:', err);
        resolve({ x: 50, y: img.naturalHeight > img.naturalWidth ? 35 : 50 });
      }
    };

    img.onerror = () => {
      resolve({ x: 50, y: 50 });
    };
  });
}
