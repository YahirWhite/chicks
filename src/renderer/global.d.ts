import type { ChiksApi } from '../shared/types';

declare global {
  interface Window {
    chiksApi: ChiksApi;
  }
}

export {};
