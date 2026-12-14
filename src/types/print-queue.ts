export type PrintColorMode = "bw" | "color";
export type ImagePrepColorMode = "original" | "bw-contrast";
export type PrintSideMode = "single" | "double";
export type PaperSize = "A4" | "Letter" | "Legal" | "A3";
export type PrintJobStatus =
  | "pending"
  | "queued"
  | "printing"
  | "printed"
  | "completed"
  | "cancelled";

export interface PrintSettings {
  copies: number;
  colorMode: PrintColorMode;
  sideMode: PrintSideMode;
  paperSize: PaperSize;
  pageRange: string;
  notes?: string;
  imagePrep?: {
    rotationDeg: number;
    wasCropped: boolean;
    colorFilter: ImagePrepColorMode;
  };
}

export interface ShopDocument {
  shopId: string;
  name: string;
  ownerName?: string;
  address?: string;
  phone?: string;
  pricingNote?: string;
  isAcceptingJobs: boolean;
  nextTokenNumber: number;
  dailyCounterDate?: string;
  dailyCounterValue?: number;
  createdAt: string;
  updatedAt: string;
}

export interface PrintJobDocument {
  jobId: string;
  shopId: string;
  indexNumber: number;
  indexCode: string;
  dailyDate?: string;
  tokenNumber: number;
  tokenCode: string;
  customerName: string;
  customerPhone?: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  storagePath: string;
  downloadUrl: string;
  printSettings: PrintSettings;
  copies: number;
  colorMode: PrintColorMode;
  sideMode: PrintSideMode;
  paperSize: PaperSize;
  pageRange: string;
  notes?: string;
  status: PrintJobStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ShopSession {
  shopId: string;
  shopName: string;
  iat: number;
  exp: number;
}
