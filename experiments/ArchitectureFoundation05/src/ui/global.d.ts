export interface Arch17Info {
  ready: boolean; scenario: string; label: string; frame: number; chapterId: string | null; chapterLabel: string | null;
  stageKey: string | null; stageProgress: number | null; superProgress: number | null; cut: number; explode: number;
  hash: string; hashFull: string; components: number; relations: number; visible: number; above_ground_visible: number;
  meshCount: number; view: string; playing: boolean; three: string; canvas: { width: number; height: number } | null;
  options: Record<string, unknown>;
}
export interface Arch17Api {
  setScenario(s: string): void; setView(v: string): void; setOption(k: string, v: unknown): void; setExplode(v: number | null): void;
  seekFrame(f: number): void; play(): void; pause(): void; setCinema(on: boolean): void; getInfo(): Arch17Info; probe(): unknown;
}
declare global {
  interface Window { ARCH17?: Arch17Api; __ready?: boolean; __initError?: string; }
}
export default {};