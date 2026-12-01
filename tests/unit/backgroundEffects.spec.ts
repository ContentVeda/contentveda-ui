import { defaultBackgroundEffectPlugin, BackgroundEffectContext, detectHighlightRegionsFromImageData } from '../../src/utils/backgroundEffects';

describe('backgroundEffects', () => {
  it('should start an effect and populate ctxBox', () => {
    const canvas = document.createElement('canvas');
    canvas.getContext = vi.fn().mockReturnValue({
      clearRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      fill: vi.fn(),
      arc: vi.fn(),
    });
    
    const ctxBox: BackgroundEffectContext = { animationFrameId: null, resizeHandler: null, resizeObserver: null };
    defaultBackgroundEffectPlugin.start(canvas, 'particles', ctxBox);
    
    expect(ctxBox.animationFrameId).not.toBeNull();
    expect(ctxBox.resizeHandler).not.toBeNull();
    
    // Cleanup
    defaultBackgroundEffectPlugin.stop(ctxBox);
    expect(ctxBox.animationFrameId).toBeNull();
  });

  it.each(['highlight', 'highlight-white', 'highlight-blue', 'highlight-warm'] as const)(
    'should start and stop the %s effect cleanly',
    (effectName) => {
      const canvas = document.createElement('canvas');
      const mockGrad = { addColorStop: vi.fn() };
      canvas.getContext = vi.fn().mockReturnValue({
        clearRect: vi.fn(),
        beginPath: vi.fn(),
        closePath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        quadraticCurveTo: vi.fn(),
        stroke: vi.fn(),
        fill: vi.fn(),
        arc: vi.fn(),
        ellipse: vi.fn(),
        save: vi.fn(),
        restore: vi.fn(),
        createLinearGradient: vi.fn().mockReturnValue(mockGrad),
        createRadialGradient: vi.fn().mockReturnValue(mockGrad),
      });

      const ctxBox: BackgroundEffectContext = { animationFrameId: null, resizeHandler: null, resizeObserver: null };
      defaultBackgroundEffectPlugin.start(canvas, effectName, ctxBox);

      expect(ctxBox.animationFrameId).not.toBeNull();
      expect(ctxBox.resizeHandler).not.toBeNull();

      defaultBackgroundEffectPlugin.stop(ctxBox);
      expect(ctxBox.animationFrameId).toBeNull();
    }
  );

  it('should detect a distinct foreground object in ImageData for highlight', () => {
    const w = 144;
    const h = 80;
    const data = new Uint8ClampedArray(w * h * 4);
    // Dark uniform background (#101828)
    for (let i = 0; i < w * h; i++) {
      data[i * 4] = 16;
      data[i * 4 + 1] = 24;
      data[i * 4 + 2] = 40;
      data[i * 4 + 3] = 255;
    }
    // Bright distinct object in the middle-right (x: 80..112, y: 20..56)
    for (let y = 20; y < 56; y++) {
      for (let x = 80; x < 112; x++) {
        const idx = (y * w + x) * 4;
        data[idx] = 255;
        data[idx + 1] = 180;
        data[idx + 2] = 20;
        data[idx + 3] = 255;
      }
    }
    const regions = detectHighlightRegionsFromImageData({ data, width: w, height: h } as ImageData);
    expect(regions.length).toBeGreaterThanOrEqual(1);
    const obj = regions[0];
    expect(obj.x).toBeGreaterThan(0.4);
    expect(obj.width).toBeGreaterThan(0.1);
    expect(obj.height).toBeGreaterThan(0.2);
  });
  
  it('should handle "none" effect properly', () => {
    const canvas = document.createElement('canvas');
    const ctxBox: BackgroundEffectContext = { animationFrameId: null, resizeHandler: null, resizeObserver: null };
    defaultBackgroundEffectPlugin.start(canvas, 'none', ctxBox);
    
    expect(ctxBox.animationFrameId).toBeNull();
  });

  it('should fall back to "none" on invalid effect', () => {
    const canvas = document.createElement('canvas');
    const ctxBox: BackgroundEffectContext = { animationFrameId: null, resizeHandler: null, resizeObserver: null };
    defaultBackgroundEffectPlugin.start(canvas, 'invalid_effect' as any, ctxBox);
    
    expect(ctxBox.animationFrameId).toBeNull();
  });
});
