declare module 'qrcode' {
  interface QRCodeToDataURLOptions {
    errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
    type?: 'image/png' | 'image/jpeg' | 'image/webp';
    quality?: number;
    margin?: number;
    width?: number;
    color?: {
      dark?: string;
      light?: string;
    };
  }

  interface QRCodeToStringOptions {
    errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
    type?: 'terminal' | 'terminal256';
    width?: number;
    margin?: number;
  }

  function toDataURL(
    data: string | Buffer,
    options?: QRCodeToDataURLOptions
  ): Promise<string>;

  function toDataURL(
    data: string | Buffer,
    options: QRCodeToDataURLOptions,
    callback: (err: Error | null, url?: string) => void
  ): void;

  function toString(
    data: string | Buffer,
    options?: QRCodeToStringOptions
  ): Promise<string>;

  function toString(
    data: string | Buffer,
    options: QRCodeToStringOptions,
    callback: (err: Error | null, str?: string) => void
  ): void;

  function toFile(
    path: string,
    data: string | Buffer,
    options?: QRCodeToDataURLOptions
  ): Promise<void>;

  function toFile(
    path: string,
    data: string | Buffer,
    options: QRCodeToDataURLOptions,
    callback: (err: Error | null) => void
  ): void;
}

export default module;
