export const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
export const fmt = (x: number, d = 2): string => (Number.isFinite(x) ? x.toFixed(d) : '–');
export const roomFromUrl = (): string => new URLSearchParams(location.search).get('room') ?? 'test';
