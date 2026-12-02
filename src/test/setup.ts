import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => {
  cleanup();
});

const gtmContainerMeta = document.createElement('meta');
gtmContainerMeta.name = 'gtm-container-id';
gtmContainerMeta.content = 'GTM-P4CNJSPJ';
document.head.appendChild(gtmContainerMeta);

const clarityProjectMeta = document.createElement('meta');
clarityProjectMeta.name = 'clarity-project-id';
clarityProjectMeta.content = 'zmtmfhl7wo';
document.head.appendChild(clarityProjectMeta);

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  }),
});

window.scrollTo = () => undefined;
Element.prototype.scrollIntoView = () => undefined;
