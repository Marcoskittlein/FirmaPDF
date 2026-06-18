import React, { useState, useEffect, useRef } from "react";
import {
  FileText,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Download,
  Loader2,
  Brush,
  Image as ImageIcon,
  ChevronRight,
  Trash2,
  RefreshCw,
  Sliders,
  FileSignature,
  History,
  Info,
  Check
} from "lucide-react";
import { PDFDocument } from "pdf-lib";

import { SignatureMode, SignatureConfig, SignableFile, PageSelection, PositionAnchor } from "./types";
import { signPdf } from "./utils/pdfSigner";
import { removeImageBackground } from "./utils/imageProcessor";
import SignaturePad from "./components/SignaturePad";
import SignaturePlacementPreview from "./components/SignaturePlacementPreview";

// LocalStorage Keys
const LOCAL_STORAGE_SIGNATURE_KEY = "pdf_signer_saved_signature";
const LOCAL_STORAGE_CONFIG_KEY = "pdf_signer_saved_config";
const LOCAL_STORAGE_MODE_KEY = "pdf_signer_saved_mode";

export default function App() {
  // Config state
  const [config, setConfig] = useState<SignatureConfig>({
    anchor: "bottom-right",
    offsetX: 40,
    offsetY: 40,
    width: 140,
    height: 60,
    maintainAspectRatio: true,
    pageSelection: "last",
    customPages: "1",
    removeBg: false,
    bgThreshold: 35,
  });

  // Base64 Signature storage
  const [signatureMode, setSignatureMode] = useState<SignatureMode>("draw");
  const [signatureRaw, setSignatureRaw] = useState<string | null>(null);
  const [signatureProcessed, setSignatureProcessed] = useState<string | null>(null);
  const [rememberSignature, setRememberSignature] = useState(true);

  // Signable PDFs list
  const [files, setFiles] = useState<SignableFile[]>([]);
  const [isProcessingAll, setIsProcessingAll] = useState(false);
  const [notification, setNotification] = useState<{
    text: string;
    type: "success" | "error" | "info" | null;
  }>({ text: "", type: null });

  // Refs
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const signatureFileInputRef = useRef<HTMLInputElement | null>(null);

  // Load saved preferences from LocalStorage
  useEffect(() => {
    try {
      const savedConfig = localStorage.getItem(LOCAL_STORAGE_CONFIG_KEY);
      if (savedConfig) {
        setConfig(JSON.parse(savedConfig));
      }

      const savedMode = localStorage.getItem(LOCAL_STORAGE_MODE_KEY) as SignatureMode;
      if (savedMode) {
        setSignatureMode(savedMode);
      }

      const savedSig = localStorage.getItem(LOCAL_STORAGE_SIGNATURE_KEY);
      if (savedSig) {
        setSignatureRaw(savedSig);
      }
    } catch (e) {
      console.error("No se pudieron cargar las preferencias de localStorage", e);
    }
  }, []);

  // Save config to LocalStorage on change
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_CONFIG_KEY, JSON.stringify(config));
    } catch (e) {
      console.error("Fallo al guardar configuración", e);
    }
  }, [config]);

  // Save mode to LocalStorage on change
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_MODE_KEY, signatureMode);
    } catch (e) {
      console.error("Fallo al guardar modo", e);
    }
  }, [signatureMode]);

  // Perform background-removal filter when raw uploaded signature changes
  useEffect(() => {
    if (!signatureRaw) {
      setSignatureProcessed(null);
      return;
    }

    if (signatureMode === "upload" && config.removeBg) {
      removeImageBackground(signatureRaw, config.bgThreshold).then((processed) => {
        setSignatureProcessed(processed);
      });
    } else {
      setSignatureProcessed(signatureRaw);
    }

    // Persist signature if checked
    if (rememberSignature) {
      try {
        localStorage.setItem(LOCAL_STORAGE_SIGNATURE_KEY, signatureRaw);
      } catch (e) {
        console.warn("La firma es demasiado grande para caber en localStorage.", e);
      }
    } else {
      localStorage.removeItem(LOCAL_STORAGE_SIGNATURE_KEY);
    }
  }, [signatureRaw, signatureMode, config.removeBg, config.bgThreshold, rememberSignature]);

  // Trigger notice
  const showNotification = (text: string, type: "success" | "error" | "info") => {
    setNotification({ text, type });
    setTimeout(() => {
      setNotification({ text: "", type: null });
    }, 5000);
  };

  // Convert files info on file selection
  const handlePdfUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const newFiles: SignableFile[] = [];

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      if (file.type !== "application/pdf") {
        showNotification(`El archivo "${file.name}" no es un PDF válido.`, "error");
        continue;
      }

      try {
        const buffer = await file.arrayBuffer();
        
        // Fast PDF load to get total page counts
        const pdfDoc = await PDFDocument.load(buffer, { updateMetadata: false });
        const pageCount = pdfDoc.getPageCount();

        newFiles.push({
          id: `${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
          name: file.name,
          size: file.size,
          pageCount,
          status: "pending",
          originalArrayBuffer: buffer,
        });
      } catch (e) {
        showNotification(`Error al leer el PDF "${file.name}": ${e instanceof Error ? e.message : String(e)}`, "error");
      }
    }

    if (newFiles.length > 0) {
      setFiles((prev) => [...prev, ...newFiles]);
      showNotification(`Se agregaron ${newFiles.length} documento(s) PDF a la cola.`, "success");
    }

    // Reset file input reference so user can upload same files again if wanted
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Upload signature handler
  const handleSignatureFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showNotification("Por favor, sube un formato de imagen válido (PNG, JPG, BMP).", "error");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const imgUrl = event.target?.result as string;
      if (imgUrl) {
        setSignatureRaw(imgUrl);
        showNotification("Firma de imagen cargada con éxito.", "success");
      }
    };
    reader.onerror = () => {
      showNotification("Error de lectura para el archivo de firma.", "error");
    };
    reader.readAsDataURL(file);
  };

  // Perform signing on a single file
  const processSingleFile = async (fileId: string): Promise<boolean> => {
    if (!signatureProcessed) {
      showNotification("Debe proporcionar o dibujar su firma primero.", "error");
      return false;
    }

    const fileIndex = files.findIndex((f) => f.id === fileId);
    if (fileIndex === -1) return false;

    // Set file processing status
    setFiles((prev) =>
      prev.map((f) => (f.id === fileId ? { ...f, status: "processing" } : f))
    );

    try {
      const targetFile = files[fileIndex];
      const signedBytes = await signPdf(
        targetFile.originalArrayBuffer,
        signatureProcessed,
        config
      );

      // Create downloadable local Blob
      const resultBlob = new Blob([signedBytes], { type: "application/pdf" });
      const signedBlobUrl = URL.createObjectURL(resultBlob);

      setFiles((prev) =>
        prev.map((f) =>
          f.id === fileId
            ? {
                ...f,
                status: "completed",
                signedBlobUrl,
                signedSize: signedBytes.length,
              }
            : f
        )
      );
      return true;
    } catch (e) {
      const errorMsg = e instanceof Error ? e.message : "Error desconocido al firmar.";
      setFiles((prev) =>
        prev.map((f) => (f.id === fileId ? { ...f, status: "failed", error: errorMsg } : f))
      );
      return false;
    }
  };

  // Perform sign workflow on all pending documents
  const handleSignAll = async () => {
    if (!signatureProcessed) {
      showNotification("Proporciona una imagen o dibuja tu firma antes de estampar.", "error");
      return;
    }

    const pendingFiles = files.filter((f) => f.status === "pending" || f.status === "failed");
    if (pendingFiles.length === 0) {
      showNotification("No hay archivos pendientes de firma en la cola.", "info");
      return;
    }

    setIsProcessingAll(true);
    let signedCount = 0;

    for (const doc of pendingFiles) {
      const success = await processSingleFile(doc.id);
      if (success) signedCount++;
    }

    setIsProcessingAll(false);
    showNotification(`Se han procesado exitosamente ${signedCount} documento(s).`, "success");
  };

  // Trigger Browser Download for a processed file
  const downloadSignedPdf = (file: SignableFile) => {
    if (!file.signedBlobUrl) return;

    // Append "-firmado.pdf" standard commercial name
    const orgName = file.name.endsWith(".pdf") ? file.name.slice(0, -4) : file.name;
    const downloadName = `${orgName}_firmado.pdf`;

    const downloadLink = document.createElement("a");
    downloadLink.href = file.signedBlobUrl;
    downloadLink.download = downloadName;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
  };

  // Download all completed PDFs in immediate sequential order
  const downloadAllSigned = () => {
    const completed = files.filter((f) => f.status === "completed");
    if (completed.length === 0) {
      showNotification("No hay ningún documento firmado listo para descargar.", "info");
      return;
    }

    completed.forEach((file) => {
      downloadSignedPdf(file);
    });
    showNotification(`Descargando ${completed.length} archivo(s)...`, "success");
  };

  // Clears a file from the list
  const removeFile = (id: string) => {
    setFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target?.signedBlobUrl) {
        URL.revokeObjectURL(target.signedBlobUrl);
      }
      return prev.filter((f) => f.id !== id);
    });
  };

  // Clear all list
  const clearAllFiles = () => {
    files.forEach((file) => {
      if (file.signedBlobUrl) {
        URL.revokeObjectURL(file.signedBlobUrl);
      }
    });
    setFiles([]);
    showNotification("Lista de documentos vaciada.", "info");
  };

  // Empty the current loaded signature
  const clearSavedSignature = () => {
    setSignatureRaw(null);
    setSignatureProcessed(null);
    try {
      localStorage.removeItem(LOCAL_STORAGE_SIGNATURE_KEY);
    } catch (e) {}
    showNotification("Firma limpiada de la memoria caché.", "info");
  };

  // Formats file memory metrics cleanly
  const formatBytes = (bytes: number, decimals = 1) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + " " + sizes[i];
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center">
      {/* Visual Header */}
      <header className="w-full bg-white border-b border-slate-200 py-6 px-4 md:px-8 shadow-sm">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-md shadow-blue-100">
              <FileSignature className="w-5.5 h-5.5" />
            </div>
            <div>
              <h1 className="text-xl font-bold font-display tracking-tight text-slate-900 leading-none flex flex-wrap items-center gap-2">
                <span>FirmarPDF</span>
                <span className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md">
                  GRUPO CBS SRL
                </span>
              </h1>
              <p className="text-xs text-slate-500 mt-1">Estampe una firma fija rápidamente y de manera 100% local</p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="flex flex-col items-end hidden sm:flex">
              <span className="text-xs font-semibold text-slate-700">Cuenta Profesional</span>
              <span className="text-[10px] text-slate-400 font-mono">ID: {sessionStorage.getItem("user-session") || "Estándar"}</span>
            </div>
            <span className="flex items-center gap-1.5 px-3 py-1 bg-blue-50 text-blue-700 text-xs font-semibold rounded-full border border-blue-200">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></span>
              Procesamiento 100% Local (Seguro)
            </span>
          </div>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="w-full max-w-6xl mx-auto px-4 md:px-8 py-8 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* LEFT COLUMN: Signature Setup (Image or Draw) (5 Cols on large) */}
        <section className="lg:col-span-12 xl:col-span-5 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col gap-6">
            <div>
              <h2 className="text-base font-bold text-slate-900 font-display">1. Configura tu Firma</h2>
              <p className="text-xs text-slate-500">Carga una foto de tu firma o dibújala directamente con tu pantalla/ratón</p>
            </div>

            {/* Selector de modo */}
            <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-lg" id="signature-mode-tabs">
              <button
                id="tab-draw-sig"
                type="button"
                onClick={() => setSignatureMode("draw")}
                className={`py-2 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                  signatureMode === "draw"
                    ? "bg-white text-blue-600 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Brush className="w-3.5 h-3.5" />
                <span>Dibujar Firma</span>
              </button>
              <button
                id="tab-upload-sig"
                type="button"
                onClick={() => setSignatureMode("upload")}
                className={`py-2 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                  signatureMode === "upload"
                    ? "bg-white text-blue-600 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Subir Imagen</span>
              </button>
            </div>

            {/* Tab content */}
            {signatureMode === "draw" ? (
              <SignaturePad
                onSave={(base64) => setSignatureRaw(base64)}
                onClear={() => setSignatureRaw(null)}
              />
            ) : (
              <div className="space-y-4">
                {signatureRaw ? (
                  <div className="relative border border-slate-200 rounded-xl p-4 bg-slate-50/50 flex flex-col items-center justify-center min-h-[140px]">
                    <img
                      src={signatureProcessed || signatureRaw}
                      alt="Vista previa firma cargada"
                      className="max-h-[100px] object-contain"
                      referrerPolicy="no-referrer"
                    />
                    <button
                      id="reset-uploaded-sig-btn"
                      type="button"
                      onClick={clearSavedSignature}
                      className="absolute top-2 right-2 p-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-md shadow-sm transition-colors"
                      title="Eliminar imagen"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div
                    id="signature-file-dropzone"
                    onClick={() => signatureFileInputRef.current?.click()}
                    className="border-2 border-dashed border-slate-200 hover:border-slate-350 bg-slate-50 hover:bg-slate-100/50 rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-all group"
                  >
                    <UploadCloud className="w-10 h-10 text-slate-400 group-hover:text-slate-600 mb-3 transition-colors stroke-1" />
                    <span className="text-xs font-semibold text-slate-700">Seleccionar imagen de firma</span>
                    <span className="text-[10px] text-slate-400 mt-1">PNG, JPG o BMP con buena iluminación</span>
                    <input
                      id="signature-image-uploader"
                      ref={signatureFileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleSignatureFileUpload}
                      className="hidden"
                    />
                  </div>
                )}

                {/* BACKGROUND REMOVAL STENCIL */}
                {signatureRaw && (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-150 space-y-3" id="bg-removal-panel">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <input
                          id="remove-white-bg-toggle"
                          type="checkbox"
                          checked={config.removeBg}
                          onChange={(e) => setConfig({ ...config, removeBg: e.target.checked })}
                          className="rounded border-slate-300 text-slate-900 focus:ring-slate-500"
                        />
                        <label htmlFor="remove-white-bg-toggle" className="text-xs font-bold text-slate-700 cursor-pointer">
                          Remover Fondo de Papel
                        </label>
                      </div>
                      <span className="text-[10px] text-amber-600 font-semibold bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">Recomendado</span>
                    </div>

                    {config.removeBg && (
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-[11px] font-medium text-slate-500">
                          <label htmlFor="bg-threshold-slider">Sensibilidad del borrador</label>
                          <span>{config.bgThreshold}%</span>
                        </div>
                        <input
                          id="bg-threshold-slider"
                          type="range"
                          min="10"
                          max="80"
                          step="2"
                          value={config.bgThreshold}
                          onChange={(e) => setConfig({ ...config, bgThreshold: parseInt(e.target.value, 10) })}
                          className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-slate-900"
                        />
                        <p className="text-[10px] text-slate-400 leading-normal">
                          Incrementa para remover sombras grises ligeras. Baja el valor si tu firma de tinta se empieza a ver desgastada.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Remember signature switch */}
            <div className="flex items-center justify-between pt-4 border-t border-slate-100" id="remember-sig-setting">
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-slate-800">Recordar firma de tinta</span>
                <span className="text-[10px] text-slate-400">La guardará localmente en este navegador</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  id="remember-sig-checkbox"
                  type="checkbox"
                  checked={rememberSignature}
                  onChange={(e) => setRememberSignature(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
              </label>
            </div>
          </div>

          {/* PAGE CHOICE CONFIG - NESTED FOR PERFECT COMPACTNESS */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 font-display">2. ¿En qué páginas estampar?</h2>
              <p className="text-xs text-slate-500">Selecciona en un clic dónde se firmará cada documento</p>
            </div>

            <div className="grid grid-cols-2 gap-2" id="page-selection-modes">
              {[
                { label: "Última Página", value: "last", desc: "Común en contratos" },
                { label: "Primera Página", value: "first", desc: "Portadas o oficios" },
                { label: "Todas las Páginas", value: "all", desc: "Visados y rúbricas" },
                { label: "Rango manual", value: "custom", desc: "Números específicos" },
              ].map((p) => {
                const active = config.pageSelection === p.value;
                return (
                  <button
                    key={p.value}
                    id={`page-sel-btn-${p.value}`}
                    type="button"
                    onClick={() => setConfig({ ...config, pageSelection: p.value as PageSelection })}
                    className={`p-3 rounded-xl border text-left transition-all flex flex-col gap-0.5 ${
                      active
                        ? "bg-blue-600 border-blue-700 text-white shadow-md shadow-blue-100"
                        : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300"
                    }`}
                  >
                    <span className="text-xs font-bold leading-none">{p.label}</span>
                    <span className={`text-[9px] ${active ? "text-blue-100" : "text-slate-400"}`}>{p.desc}</span>
                  </button>
                );
              })}
            </div>

            {config.pageSelection === "custom" && (
              <div className="space-y-1.5 p-3 rounded-lg border border-dashed border-slate-200 bg-slate-50/50">
                <div className="flex justify-between items-center">
                  <label htmlFor="custom-pages-input" className="text-xs font-bold text-slate-700">Páginas a firmar:</label>
                  <span className="text-[10px] text-slate-400">1-basado</span>
                </div>
                <input
                  id="custom-pages-input"
                  type="text"
                  placeholder="Ej: 1, 3, 5-7 (o cualquier lista)"
                  value={config.customPages}
                  onChange={(e) => setConfig({ ...config, customPages: e.target.value })}
                  className="w-full bg-white border border-slate-200 text-slate-800 px-3 py-1.5 text-xs rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-400"
                />
                <p className="text-[9px] text-slate-400">
                  Usa guiones para rangos (ej: <span className="font-mono">2-4</span>) y comas para separar páginas sueltas.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* RIGHT COLUMN: Visual Layout Config & Upload List (7 Cols) */}
        <section className="lg:col-span-12 xl:col-span-7 space-y-6 flex flex-col">
          
          {/* VISUAL POSITIONER */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 font-display">3. Modificar Ubicación Fija</h2>
              <p className="text-xs text-slate-500">La firma se estampará en estas coordenadas idénticas en todos tus PDFs</p>
            </div>

            <SignaturePlacementPreview
              config={config}
              onChangeConfig={setConfig}
              signatureImage={signatureProcessed}
            />
          </div>

          {/* PDF UPLOAD & QUEUE BOARD */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex-1 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900 font-display">4. Subir PDFs para Firmar</h2>
                <p className="text-xs text-slate-500">Carga múltiples contratos o documentos para firmar en lote</p>
              </div>
              
              {files.length > 0 && (
                <button
                  id="clear-all-files-btn"
                  onClick={clearAllFiles}
                  className="text-xs text-rose-600 hover:text-rose-700 font-semibold flex items-center gap-1 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-2.5 py-1 rounded-lg transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Limpiar cola</span>
                </button>
              )}
            </div>

            {/* PDF Uploader Area */}
            <div
              id="pdf-drop-target"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (e.dataTransfer.files) handlePdfUpload(e.dataTransfer.files);
              }}
              className="border-2 border-dashed border-slate-200 hover:border-slate-350 bg-slate-50 hover:bg-slate-100/50 rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-all group"
            >
              <UploadCloud className="w-12 h-12 text-slate-400 group-hover:text-slate-600 mb-3 transition-colors stroke-1" />
              <p className="text-xs font-semibold text-slate-700">Arrastra tus archivos PDF aquí o haz clic para subir</p>
              <p className="text-[10px] text-slate-400 mt-1">Soporta carga masiva de múltiples archivos en simultáneo</p>
              <input
                id="main-pdf-uploader"
                ref={fileInputRef}
                type="file"
                accept=".pdf"
                multiple
                onChange={(e) => handlePdfUpload(e.target.files)}
                className="hidden"
              />
            </div>

            {/* List queue */}
            {files.length > 0 ? (
              <div className="space-y-3 flex-1 overflow-y-auto max-h-[320px] pr-1" id="file-queue-list">
                {files.map((file) => {
                  const isPending = file.status === "pending";
                  const isProcessing = file.status === "processing";
                  const isCompleted = file.status === "completed";
                  const isFailed = file.status === "failed";

                  return (
                    <div
                      key={file.id}
                      className={`p-3.5 rounded-xl border flex items-center justify-between gap-4 transition-all ${
                        isCompleted
                          ? "bg-slate-50 border-slate-200"
                          : isFailed
                          ? "bg-rose-50/50 border-rose-200"
                          : isProcessing
                          ? "bg-blue-50/30 border-blue-200"
                          : "bg-white border-slate-200"
                      }`}
                    >
                      <div className="flex items-center gap-3 overflow-hidden min-w-0">
                        <div
                          className={`p-2 rounded-lg flex-shrink-0 flex items-center justify-center ${
                            isCompleted
                              ? "bg-emerald-100 text-emerald-800"
                              : isFailed
                              ? "bg-rose-100 text-rose-800"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          <FileText className="w-5 h-5 flex-shrink-0" />
                        </div>
                        
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-bold text-slate-900 truncate" title={file.name}>
                            {file.name}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono mt-0.5">
                            Tamaño: {formatBytes(file.size)} | Páginas: {file.pageCount}
                          </span>
                        </div>
                      </div>

                      {/* Status / Actions */}
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {/* If Pending */}
                        {isPending && (
                          <button
                            id={`sign-single-btn-${file.id}`}
                            onClick={() => processSingleFile(file.id)}
                            disabled={!signatureProcessed}
                            className="bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-semibold py-1.5 px-3 rounded-md text-xs transition-all flex items-center gap-1 shadow-sm shadow-blue-100 active:scale-95"
                          >
                            <span>Firmar</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {/* If Processing */}
                        {isProcessing && (
                          <div className="flex items-center gap-1.5 text-blue-600 text-xs font-bold leading-none py-1.5 px-3">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Firmando...</span>
                          </div>
                        )}

                        {/* If Completed */}
                        {isCompleted && (
                          <div className="flex items-center gap-2">
                            <span className="text-emerald-700 text-xs font-bold flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Firmado</span>
                            </span>
                            <button
                              id={`download-single-btn-${file.id}`}
                              onClick={() => downloadSignedPdf(file)}
                              className="p-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md transition-all shadow-sm shadow-blue-100 active:scale-95"
                              title="Descargar PDF firmado"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        {/* If Failed */}
                        {isFailed && (
                          <div className="flex items-center gap-2">
                            <span className="text-rose-600 text-xs font-bold flex items-center gap-1" title={file.error}>
                              <AlertCircle className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Error</span>
                            </span>
                            <button
                              id={`retry-single-btn-${file.id}`}
                              onClick={() => processSingleFile(file.id)}
                              className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md border border-slate-200 transition-colors"
                              title="Reintentar firmado"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        {/* Delete from list */}
                        <button
                          id={`remove-file-btn-${file.id}`}
                          onClick={() => removeFile(file.id)}
                          className="p-1.5 bg-white hover:bg-slate-50 border border-slate-200 hover:text-rose-600 text-slate-450 rounded-md transition-colors"
                          title="Remover de la lista"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="border border-dashed border-slate-200 rounded-xl p-8 flex flex-col items-center justify-center text-center text-slate-400 min-h-[140px]">
                <FileText className="w-8 h-8 opacity-40 mb-2 stroke-1" />
                <p className="text-xs">No hay archivos en la cola de firmado todavía.</p>
              </div>
            )}

            {/* Workflow Stamp Controllers */}
            {files.length > 0 && (
              <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row gap-3">
                <button
                  id="sign-all-queue-btn"
                  onClick={handleSignAll}
                  disabled={isProcessingAll || !signatureProcessed || files.filter(f => f.status === "pending" || f.status === "failed").length === 0}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold py-3 px-4 rounded-xl text-xs sm:text-sm tracking-wide transition-all shadow-lg shadow-blue-100 flex items-center justify-center gap-2 active:scale-[0.98]"
                >
                  {isProcessingAll ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Firmando todos los PDFs...</span>
                    </>
                  ) : (
                    <>
                      <FileSignature className="w-4 h-4" />
                      <span>Firmar Todos los PDFs Pendientes ({files.filter(f => f.status === "pending" || f.status === "failed").length})</span>
                    </>
                  )}
                </button>

                {files.filter((f) => f.status === "completed").length > 0 && (
                  <button
                    id="download-all-signed-btn"
                    onClick={downloadAllSigned}
                    className="sm:px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-4 rounded-xl text-xs sm:text-sm tracking-wide transition-all shadow-lg shadow-emerald-100 flex items-center justify-center gap-2 active:scale-[0.98]"
                  >
                    <Download className="w-4 h-4" />
                    <span>Descargar Firmados ({files.filter((f) => f.status === "completed").length})</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Floating Notifications Toaster */}
      {notification.text && (
        <div
          id="system-notification-toast"
          className={`fixed bottom-6 right-6 z-50 p-4 rounded-xl shadow-lg border flex items-center gap-3 transition-transform animate-in slide-in-from-bottom duration-300 ${
            notification.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : notification.type === "error"
              ? "bg-rose-50 border-rose-250 text-rose-800"
              : "bg-blue-50 border-blue-200 text-blue-800"
          }`}
        >
          {notification.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
          ) : notification.type === "error" ? (
            <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0" />
          ) : (
            <Info className="w-5 h-5 text-blue-600 flex-shrink-0" />
          )}
          <span className="text-xs font-semibold leading-normal">{notification.text}</span>
        </div>
      )}

      {/* Informative Help Guide footer */}
      <footer className="w-full bg-slate-100 border-t border-slate-200 py-6 text-center text-[11px] text-slate-500 font-mono mt-8">
        <div className="max-w-6xl mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-3">
          <p>© {new Date().getFullYear()} Firmador de PDF Local. Sin servidores externos implicados.</p>
          <div className="flex gap-4">
            <span className="text-slate-400">Desarrollado en base a pdf-lib & Canvas</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
