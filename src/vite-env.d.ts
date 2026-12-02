/// <reference types="vite/client" />

interface Window {
  dataLayer?: unknown[];
  gtag?: (...arguments_: unknown[]) => void;
  clarity?: ((...arguments_: unknown[]) => void) & {
    q?: unknown[][];
  };
}
