import React from "react";
import { PositionAnchor, SignatureConfig } from "../types";
import { Move, Settings, Check } from "lucide-react";

interface SignaturePlacementPreviewProps {
  config: SignatureConfig;
  onChangeConfig: (newConfig: SignatureConfig) => void;
  signatureImage: string | null;
}

export default function SignaturePlacementPreview({
  config,
  onChangeConfig,
  signatureImage,
}: SignaturePlacementPreviewProps) {
  // Mock container size is 240px width.
  // Standard A4 is 595pt width x 842pt height.
  // Ratio is ~0.403 (240 / 595). We'll use this factor to render scaled preview offsets.
  const scale = 240 / 595;
  const mockWidth = 240;
  const mockHeight = 340; // 595 * 1.41 ~842. Scale down is ~340px.

  // Handle anchor changes
  const handleAnchorChange = (anchor: PositionAnchor) => {
    // Reset or adapt offsets when switching anchors to prevent signature flying off-screen
    onChangeConfig({
      ...config,
      anchor,
      offsetX: Math.min(config.offsetX, 150),
      offsetY: Math.min(config.offsetY, 150),
    });
  };

  // Calculate CSS positions based on anchor and offset
  const getSignatureStyle = () => {
    const sw = Math.floor(config.width * scale);
    const sh = Math.floor(config.height * scale);
    const sx = Math.floor(config.offsetX * scale);
    const sy = Math.floor(config.offsetY * scale);

    const baseStyle: React.CSSProperties = {
      width: `${sw}px`,
      height: `${sh}px`,
      position: "absolute",
      transition: "all 0.15s ease-out",
    };

    switch (config.anchor) {
      case "top-left":
        return {
          ...baseStyle,
          top: `${sy}px`,
          left: `${sx}px`,
        };
      case "top-right":
        return {
          ...baseStyle,
          top: `${sy}px`,
          right: `${sx}px`,
        };
      case "bottom-left":
        return {
          ...baseStyle,
          bottom: `${sy}px`,
          left: `${sx}px`,
        };
      case "bottom-right":
        return {
          ...baseStyle,
          bottom: `${sy}px`,
          right: `${sx}px`,
        };
      case "center":
        return {
          ...baseStyle,
          top: `calc(50% + ${sy}px)`,
          left: `calc(50% + ${sx}px)`,
          transform: "translate(-50%, -50%)",
        };
    }
  };

  // Quick anchor presets list
  const presets: { label: string; value: PositionAnchor }[] = [
    { label: "Bajo Derecha", value: "bottom-right" },
    { label: "Bajo Izquierda", value: "bottom-left" },
    { label: "Centro", value: "center" },
    { label: "Alto Derecha", value: "top-right" },
    { label: "Alto Izquierda", value: "top-left" },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Visual Workspace Mock */}
      <div className="lg:col-span-5 flex flex-col items-center gap-3">
        <span className="text-sm font-medium text-slate-500 font-sans">
          Vista Previa del Documento
        </span>
        
        {/* Mock A4 document */}
        <div
          id="mock-document-page"
          className="relative bg-white border border-slate-250 rounded-lg shadow-md overflow-hidden"
          style={{ width: `${mockWidth}px`, height: `${mockHeight}px` }}
        >
          {/* Header watermark/lines */}
          <div className="p-4 space-y-2 pointer-events-none opacity-20">
            <div className="h-4 bg-slate-400 rounded w-1/3 mb-4"></div>
            <div className="h-2 bg-slate-300 rounded w-full"></div>
            <div className="h-2 bg-slate-300 rounded w-full"></div>
            <div className="h-2 bg-slate-300 rounded w-5/6"></div>
            <div className="h-2 bg-slate-300 rounded w-full"></div>
            <div className="h-2 bg-slate-300 rounded w-3/4"></div>
          </div>

          <div className="absolute inset-x-4 top-1/3 space-y-2 pointer-events-none opacity-10">
            <div className="h-2 bg-slate-300 rounded w-full"></div>
            <div className="h-2 bg-slate-300 rounded w-full"></div>
            <div className="h-2 bg-slate-300 rounded w-full"></div>
            <div className="h-2 bg-slate-300 rounded w-full"></div>
          </div>

          <div className="absolute inset-x-4 bottom-24 space-y-2 pointer-events-none opacity-20">
            <div className="h-2-bg-slate-300 rounded w-1/2 mb-3"></div>
            <div className="h-2 bg-slate-300 rounded w-2/3"></div>
          </div>

          {/* Centered target grid info */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none border border-slate-100 border-dashed rounded-lg">
            {config.anchor === "center" && (
              <div className="w-8 h-8 rounded-full border border-blue-200 border-dashed flex items-center justify-center bg-blue-50/50">
                <Move className="w-3.5 h-3.5 text-blue-400" />
              </div>
            )}
          </div>

          {/* Signature placement visual box */}
          <div
            id="mock-signature-box"
            style={getSignatureStyle()}
            className={`border rounded flex items-center justify-center p-0.5 select-none overflow-hidden ${
              signatureImage
                ? "border-blue-300 bg-blue-50/25"
                : "border-dashed border-rose-300 bg-rose-50/50"
            }`}
          >
            {signatureImage ? (
              <img
                src={signatureImage}
                alt="Firma"
                className="w-full h-full object-contain pointer-events-none"
                referrerPolicy="no-referrer"
              />
            ) : (
              <span className="text-[9px] text-rose-500 font-medium text-center leading-none">
                Sin firma
              </span>
            )}
          </div>
        </div>
        
        <p className="text-[11px] text-slate-400 font-mono text-center max-w-[240px]">
          Firma: {config.width}x{config.height}pt | Margen: X={config.offsetX}pt, Y={config.offsetY}pt
        </p>
      </div>

      {/* Control Details */}
      <div className="lg:col-span-7 space-y-4">
        <div>
          <label className="block text-xs font-semibold uppercase text-slate-500 tracking-wider mb-2">
            Punto de Anclaje
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" id="anchor-selector-group">
            {presets.map((p) => {
              const active = config.anchor === p.value;
              return (
                <button
                  key={p.value}
                  id={`anchor-btn-${p.value}`}
                  type="button"
                  onClick={() => handleAnchorChange(p.value)}
                  className={`py-2 px-3 text-xs rounded-lg border text-left flex items-center justify-between transition-all ${
                    active
                      ? "bg-blue-600 border-blue-700 text-white font-medium shadow-md shadow-blue-100"
                      : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-350"
                  }`}
                >
                  <span>{p.label}</span>
                  {active && <Check className="w-3.5 h-3.5 text-white" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Sliders for offsets */}
        <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200/60 shadow-sm">
          <div className="flex items-center gap-1.5 text-slate-800 font-semibold text-xs mb-1">
            <Settings className="w-3.5 h-3.5 text-slate-500" />
            <span>Ajuste de Coordenadas (pt)</span>
          </div>

          {/* Offsets inputs */}
          {config.anchor !== "center" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-medium text-slate-600">
                  <label htmlFor="offsetX-slider">
                    Margen X (Horizontal)
                  </label>
                  <span>{config.offsetX} pt</span>
                </div>
                <input
                  id="offsetX-slider"
                  type="range"
                  min="0"
                  max="400"
                  step="5"
                  value={config.offsetX}
                  onChange={(e) =>
                    onChangeConfig({ ...config, offsetX: parseInt(e.target.value, 10) })
                  }
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs font-medium text-slate-600">
                  <label htmlFor="offsetY-slider">
                    Margen Y (Vertical)
                  </label>
                  <span>{config.offsetY} pt</span>
                </div>
                <input
                  id="offsetY-slider"
                  type="range"
                  min="0"
                  max="600"
                  step="5"
                  value={config.offsetY}
                  onChange={(e) =>
                    onChangeConfig({ ...config, offsetY: parseInt(e.target.value, 10) })
                  }
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-medium text-slate-600">
                  <label htmlFor="centerX-slider">
                    Desvío horizontal
                  </label>
                  <span>{config.offsetX >= 0 ? `+${config.offsetX}` : config.offsetX} pt</span>
                </div>
                <input
                  id="centerX-slider"
                  type="range"
                  min="-200"
                  max="200"
                  step="5"
                  value={config.offsetX}
                  onChange={(e) =>
                    onChangeConfig({ ...config, offsetX: parseInt(e.target.value, 10) })
                  }
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs font-medium text-slate-600">
                  <label htmlFor="centerY-slider">
                    Desvío vertical
                  </label>
                  <span>{config.offsetY >= 0 ? `+${config.offsetY}` : config.offsetY} pt</span>
                </div>
                <input
                  id="centerY-slider"
                  type="range"
                  min="-300"
                  max="300"
                  step="5"
                  value={config.offsetY}
                  onChange={(e) =>
                    onChangeConfig({ ...config, offsetY: parseInt(e.target.value, 10) })
                  }
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
              </div>
            </div>
          )}

          {/* Size inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200/60">
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-medium text-slate-600">
                <label htmlFor="width-slider">Ancho Firma</label>
                <span>{config.width} pt</span>
              </div>
              <input
                id="width-slider"
                type="range"
                min="40"
                max="300"
                step="5"
                value={config.width}
                onChange={(e) =>
                  onChangeConfig({ ...config, width: parseInt(e.target.value, 10) })
                }
                className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs font-medium text-slate-600">
                <label id="height-slider-label" htmlFor="height-slider">Alto Firma</label>
                <span>{config.height} pt</span>
              </div>
              <input
                id="height-slider"
                type="range"
                min="20"
                max="150"
                step="5"
                value={config.height}
                onChange={(e) =>
                  onChangeConfig({ ...config, height: parseInt(e.target.value, 10) })
                }
                disabled={config.maintainAspectRatio}
                className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600 disabled:opacity-50"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1" id="aspect-ratio-toggle-box">
            <input
              id="maintain-aspect-ratio"
              type="checkbox"
              checked={config.maintainAspectRatio}
              onChange={(e) =>
                onChangeConfig({ ...config, maintainAspectRatio: e.target.checked })
              }
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <label htmlFor="maintain-aspect-ratio" className="text-xs text-slate-500 font-medium">
              Mantener proporción original del aspecto de la firma
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
