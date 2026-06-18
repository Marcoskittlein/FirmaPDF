export type SignatureMode = "upload" | "draw";

export type PageSelection = "last" | "first" | "all" | "custom";

export type PositionAnchor = 
  | "bottom-right"
  | "bottom-left"
  | "top-right"
  | "top-left"
  | "center";

export interface SignatureConfig {
  anchor: PositionAnchor;
  offsetX: number; // in pt/px equivalent
  offsetY: number; // in pt/px equivalent
  width: number; // width in points
  height: number; // height in points
  maintainAspectRatio: boolean;
  pageSelection: PageSelection;
  customPages: string; // comma-separated or ranges like '1-3'
  removeBg: boolean; // canvas transparency filter
  bgThreshold: number; // brightness threshold to make transparent
}

export interface SignableFile {
  id: string;
  name: string;
  size: number;
  pageCount: number;
  status: "pending" | "processing" | "completed" | "failed";
  error?: string;
  originalArrayBuffer: ArrayBuffer;
  signedBlobUrl?: string;
  signedSize?: number;
}
