import React, { useEffect, useRef, useState } from 'react';

interface MaskPainterProps {
  baseUrl: string | null;
  onMaskChange: (dataUrl: string | null) => void;
}

// Max history steps to prevent memory bloat
const MAX_HISTORY = 20;

const MaskPainter: React.FC<MaskPainterProps> = ({ baseUrl, onMaskChange }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const visibleCanvasRef = useRef<HTMLCanvasElement>(null);
  const hiddenCanvasRef = useRef<HTMLCanvasElement>(null);
  
  const [isDrawing, setIsDrawing] = useState(false);
  const [brushSize, setBrushSize] = useState(40);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [history, setHistory] = useState<{visible: ImageData, hidden: ImageData}[]>([]);
  
  const lastPoint = useRef<{ x: number; y: number } | null>(null);
  const hasDrawn = useRef(false);

  // Initialize canvases when image loads
  useEffect(() => {
    if (!baseUrl) {
      setImageLoaded(false);
      onMaskChange(null);
      setHistory([]);
      return;
    }

    const img = new Image();
    img.src = baseUrl;
    img.onload = () => {
      const vCanvas = visibleCanvasRef.current;
      const hCanvas = hiddenCanvasRef.current;
      if (!vCanvas || !hCanvas) return;

      const w = img.naturalWidth;
      const h = img.naturalHeight;
      const dpr = window.devicePixelRatio || 1;

      // Setup Visible Canvas (High DPI for Display)
      vCanvas.width = w * dpr;
      vCanvas.height = h * dpr;
      vCanvas.style.width = `${w}px`;
      vCanvas.style.height = `${h}px`;
      vCanvas.style.maxWidth = 'none'; 
      
      const vCtx = vCanvas.getContext('2d');
      if (vCtx) {
        vCtx.scale(dpr, dpr);
        vCtx.drawImage(img, 0, 0, w, h);
        vCtx.lineCap = 'round';
        vCtx.lineJoin = 'round';
        vCtx.strokeStyle = 'rgba(255, 0, 0, 0.45)'; // Semi-transparent Red
      }

      // Setup Hidden Mask Canvas (Strict 1:1 Resolution)
      hCanvas.width = w;
      hCanvas.height = h;
      
      const hCtx = hCanvas.getContext('2d');
      if (hCtx) {
        hCtx.clearRect(0, 0, w, h); 
        hCtx.lineCap = 'round';
        hCtx.lineJoin = 'round';
        hCtx.strokeStyle = 'rgba(255, 255, 255, 1)'; // Opaque White
      }

      setImageLoaded(true);
      hasDrawn.current = false;
      setHistory([]); // Reset history on new image
      onMaskChange(null);
    };
  }, [baseUrl, onMaskChange]);

  // Update brush size
  useEffect(() => {
    const vCanvas = visibleCanvasRef.current;
    const hCanvas = hiddenCanvasRef.current;
    if (vCanvas) {
      const ctx = vCanvas.getContext('2d');
      if (ctx) ctx.lineWidth = brushSize;
    }
    if (hCanvas) {
      const ctx = hCanvas.getContext('2d');
      if (ctx) ctx.lineWidth = brushSize;
    }
  }, [brushSize, imageLoaded]);

  const getCanvasCoordinates = (e: React.PointerEvent) => {
    const canvas = visibleCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const physicalX = (e.clientX - rect.left) * scaleX;
    const physicalY = (e.clientY - rect.top) * scaleY;

    const dpr = window.devicePixelRatio || 1;
    return { x: physicalX / dpr, y: physicalY / dpr };
  };

  const saveState = () => {
    const vCanvas = visibleCanvasRef.current;
    const hCanvas = hiddenCanvasRef.current;
    if (!vCanvas || !hCanvas) return;

    const vCtx = vCanvas.getContext('2d');
    const hCtx = hCanvas.getContext('2d');
    if (!vCtx || !hCtx) return;

    // We store the raw pixel data (ImageData)
    // visibleCanvas is scaled by DPR, so we get full res data
    const vData = vCtx.getImageData(0, 0, vCanvas.width, vCanvas.height);
    const hData = hCtx.getImageData(0, 0, hCanvas.width, hCanvas.height);

    setHistory(prev => {
      const newHistory = [...prev, { visible: vData, hidden: hData }];
      if (newHistory.length > MAX_HISTORY) {
        return newHistory.slice(newHistory.length - MAX_HISTORY);
      }
      return newHistory;
    });
  };

  const handleUndo = () => {
    if (history.length === 0) return;

    const vCanvas = visibleCanvasRef.current;
    const hCanvas = hiddenCanvasRef.current;
    if (!vCanvas || !hCanvas) return;

    const vCtx = vCanvas.getContext('2d');
    const hCtx = hCanvas.getContext('2d');
    if (!vCtx || !hCtx) return;

    // Get the last state
    const lastState = history[history.length - 1];
    
    // Restore
    vCtx.putImageData(lastState.visible, 0, 0);
    hCtx.putImageData(lastState.hidden, 0, 0);

    // Pop from history
    setHistory(prev => prev.slice(0, -1));
    
    // Check if canvas is effectively empty? 
    // For simplicity, if history is empty after pop, we assume no mask, 
    // but user might have undone to a state that still has strokes.
    // We should re-export the mask regardless.
    // We'll wait for next tick or simply export now.
    
    // Re-export mask
    // If history is now empty, it essentially means we are back to base state (no mask drawn yet or just image)
    // However, the "base state" in history isn't strictly empty if we only push on pointerDown.
    // Actually, better logic:
    // If we undo everything, we should trigger onMaskChange(null).
    // But 'putImageData' restores the pixels.
    
    // We can just export whatever is in hCanvas now.
    setTimeout(exportMask, 0);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!imageLoaded) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    
    // Save state BEFORE drawing the new stroke
    saveState();
    
    setIsDrawing(true);
    const { x, y } = getCanvasCoordinates(e);
    lastPoint.current = { x, y };
    
    drawStroke(x, y, x, y);
    hasDrawn.current = true;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDrawing || !lastPoint.current) return;
    const { x, y } = getCanvasCoordinates(e);
    drawStroke(lastPoint.current.x, lastPoint.current.y, x, y);
    lastPoint.current = { x, y };
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!isDrawing) return;
    setIsDrawing(false);
    lastPoint.current = null;
    (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    exportMask();
  };

  const drawStroke = (x1: number, y1: number, x2: number, y2: number) => {
    const vCtx = visibleCanvasRef.current?.getContext('2d');
    const hCtx = hiddenCanvasRef.current?.getContext('2d');

    if (vCtx) {
      vCtx.beginPath();
      vCtx.moveTo(x1, y1);
      vCtx.lineTo(x2, y2);
      vCtx.stroke();
    }

    if (hCtx) {
      hCtx.beginPath();
      hCtx.moveTo(x1, y1);
      hCtx.lineTo(x2, y2);
      hCtx.stroke();
    }
  };

  const exportMask = () => {
    if (hiddenCanvasRef.current) {
      // We assume if user has interacted, there's a mask.
      // If they undid everything, the canvas might be empty of strokes (just transparent).
      const dataUrl = hiddenCanvasRef.current.toDataURL('image/png');
      onMaskChange(dataUrl);
    }
  };

  const handleClear = () => {
    if (!baseUrl) return;
    saveState(); // Save before clearing so we can undo the clear
    
    const vCanvas = visibleCanvasRef.current;
    const hCanvas = hiddenCanvasRef.current;
    if (!vCanvas || !hCanvas) return;
    
    const vCtx = vCanvas.getContext('2d');
    const hCtx = hCanvas.getContext('2d');
    
    const img = new Image();
    img.src = baseUrl;
    img.onload = () => {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      
      if (vCtx) {
        vCtx.clearRect(0, 0, w, h);
        vCtx.drawImage(img, 0, 0, w, h);
      }
      
      if (hCtx) {
        hCtx.clearRect(0, 0, w, h);
      }
      
      hasDrawn.current = false;
      onMaskChange(null);
    };
  };

  if (!baseUrl) {
    return (
      <div className="w-full h-96 bg-slate-100 border-2 border-dashed border-slate-300 rounded-lg flex items-center justify-center text-slate-400">
        Upload a base image to start masking
      </div>
    );
  }

  return (
    <div className="flex flex-col w-full">
      {/* Scrollable Container */}
      <div 
        ref={containerRef}
        className="relative w-full h-[60vh] overflow-auto border border-slate-200 bg-slate-800 rounded-t-lg shadow-inner"
        style={{ cursor: 'crosshair' }}
      >
        <canvas
          ref={visibleCanvasRef}
          className="block origin-top-left mx-auto max-w-none"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          style={{ touchAction: 'none' }}
        />
        <canvas ref={hiddenCanvasRef} className="hidden" />
      </div>

      {/* Controls Toolbar */}
      <div className="bg-slate-900 p-4 rounded-b-lg flex flex-wrap items-center justify-between gap-4 text-white">
        <div className="flex items-center gap-4">
          <span className="text-sm font-medium">Brush Size: {brushSize}px</span>
          <input
            type="range"
            min={5}
            max={80}
            step={1}
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            className="w-32 h-2 bg-slate-600 rounded-lg appearance-none cursor-pointer accent-red-500"
          />
        </div>
        
        <div className="flex gap-2">
          <button
            onClick={handleUndo}
            disabled={history.length === 0}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors border border-slate-600 
              ${history.length === 0 
                ? 'bg-slate-800 text-slate-500 cursor-not-allowed' 
                : 'bg-slate-700 hover:bg-slate-600 text-white'}`}
          >
            Undo
          </button>
          <button
            onClick={handleClear}
            className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-sm font-medium rounded-md transition-colors text-red-200 hover:text-red-100 border border-slate-600"
          >
            Clear Mask
          </button>
        </div>
      </div>
    </div>
  );
};

export default MaskPainter;