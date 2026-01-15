export {};

declare global {
  namespace NodeJS {
    interface ProcessEnv {
      API_KEY: string;
      [key: string]: string | undefined;
    }
  }
}

declare module 'qrcode' {
  export function toDataURL(
    text: string | any[],
    options?: any
  ): Promise<string>;
  
  export function toCanvas(
    canvas: HTMLCanvasElement | string,
    text: string | any[],
    options?: any
  ): Promise<void>;
}