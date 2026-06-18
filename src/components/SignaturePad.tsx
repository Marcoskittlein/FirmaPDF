import React, { useRef, useState, useEffect } from "react";
import { Trash2, RotateCcw, Paintbrush } from "lucide-react";

interface SignaturePadProps {
  onSave: (base64Png: string) => void;
  onClear?: () => void;
  defaultColor?: string;
  defaultWidth?: number;
}

export default function SignaturePad({
  onSave,
  onClear,
  defaultColor = "#0f172a", // Tailwind Slate-900 / Black
  defaultWidth = 3,
}: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState(defaultColor);
  const [lineWidth, setLineWidth] = useState(defaultWidth);
  const [hasContent, setHasContent] = useState(false);

  // Colors list
  const colors = [
    { name: "Negro", value: "#0f172a" },
    { name: "Azul Real", value: "#1e40af" },
    { name: "Azul Marino", value: "#1e3a8a" },
    { name: "Rojo Firma", value: "#dc2626" },
  ];

  // Pen sizes
  const penSizes = [
    { label: "Fino", value: 2 },
    { label: "Medio", value: 4 },
    { label: "Grueso", value: 6 },
  ];

  const getCoordinates = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };

    const rect = canvas.getBoundingClientRect();
    let clientX = 0;
    let clientY = 0;

    if ("touches" in e) {
      if (e.touches.length === 0) return { x: 0, y: 0 };
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    // Account for canvas borders or padding
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;

    return { x, y };
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { x, y } = getCoordinates(e);

    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    e.preventDefault();

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { x, y } = getCoordinates(e);

    ctx.lineTo(x, y);
    ctx.stroke();
    setHasContent(true);
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    saveSignature();
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasContent(false);
    if (onClear) onClear();
  };

  const saveSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasContent) return;

    // To prevent blank saves, we check if they actually drew something
    const imgUrl = canvas.toDataURL("image/png");
    onSave(imgUrl);
  };

  // Redraw when settings change if something has been drawn (context persistence)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
    }
  }, [color, lineWidth]);

  return (
    <div className="flex flex-col gap-4">
      <div className="relative border border-dashed border-slate-300 rounded-lg bg-white overflow-hidden shadow-inner group">
        <canvas
          id="signature-pad-canvas"
          ref={canvasRef}
          width={500}
          height={200}
          className="w-full h-[200px] touch-none cursor-crosshair bg-slate-50/50"
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
        />
        
        {!hasContent && (
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-slate-400 select-none">
            <Paintbrush className="w-8 h-8 mb-2 stroke-1 animate-pulse" />
            <span className="text-sm">Dibuja tu firma con el ratón o tu dedo aquí</span>
          </div>
        )}

        {hasContent && (
          <button
            id="clear-pad-btn"
            type="button"
            onClick={clearCanvas}
            className="absolute top-3 right-3 p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-md transition-colors shadow-sm"
            title="Borrar firma"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs md:text-sm bg-slate-50 p-3 rounded-lg border border-slate-100">
        <div className="flex items-center gap-2">
          <span className="text-slate-500 font-medium font-sans">Color:</span>
          <div className="flex gap-1.5" id="color-selectors">
            {colors.map((c) => (
              <button
                key={c.value}
                id={`color-${c.value.replace("#", "")}`}
                type="button"
                onClick={() => setColor(c.value)}
                className={`w-6 h-6 rounded-full border transition-transform ${
                  color === c.value ? "scale-110 border-slate-900 ring-2 ring-slate-200" : "border-slate-200"
                }`}
                style={{ backgroundColor: c.value }}
                title={c.name}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-slate-500 font-medium">Grosor:</span>
          <div className="flex bg-white rounded-md border border-slate-200 p-0.5" id="width-selectors">
            {penSizes.map((sz) => (
              <button
                key={sz.value}
                id={`width-${sz.value}`}
                type="button"
                onClick={() => setLineWidth(sz.value)}
                className={`px-2.5 py-1 text-xs rounded transition-all ${
                  lineWidth === sz.value
                    ? "bg-blue-600 text-white font-medium shadow-sm shadow-blue-100"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                {sz.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
