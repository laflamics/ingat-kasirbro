declare module 'html5-qrcode' {
  export interface Html5QrcodeScannerConfig {
    fps?: number;
    qrbox?: { width: number; height: number } | number;
    aspectRatio?: number;
    disableFlip?: boolean;
  }

  export class Html5QrcodeScanner {
    constructor(
      elementId: string,
      config: Html5QrcodeScannerConfig,
      verbose?: boolean
    );
    render(
      onScanSuccess: (decodedText: string, decodedResult: any) => void,
      onScanFailure: (error: any) => void
    ): Promise<void>;
    clear(): Promise<void>;
  }
}
