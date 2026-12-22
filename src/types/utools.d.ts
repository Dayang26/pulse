export interface DbDoc {
  _id: string;
  _rev?: string;
  [key: string]: unknown;
}

export interface PluginEnterAction {
  code: string;
  type: 'text' | 'img' | 'files' | 'regex' | 'over' | 'window';
  payload: string | unknown[] | Record<string, unknown>;
  from: 'main' | 'panel' | 'hotkey' | 'redirect';
  option?: {
    text?: string;
  };
}

export interface MainPushAction {
  code: string;
  type: 'text' | 'img' | 'files' | 'regex' | 'over' | 'window';
  payload: string | unknown[] | Record<string, unknown>;
}

export interface MainPushResult {
  icon?: string;
  text: string;
  title?: string;
}

export interface UtoolsApi {
  onPluginReady(callback: () => void | Promise<void>): void;
  onPluginEnter(callback: (action: PluginEnterAction) => void): void;
  onPluginOut(callback: (isKill: boolean) => void): void;
  onDbPull(callback: (docs: DbDoc[]) => void): void;
  onMainPush(
    callback: (action: MainPushAction) => MainPushResult[],
    onSelect?: (action: PluginEnterAction) => boolean | undefined
  ): void;
  setExpandHeight(height: number): boolean;
  setSubInput(
    onChange: (details: { text: string }) => void,
    placeholder?: string,
    isFocus?: boolean
  ): boolean;
  removeSubInput(): boolean;
  setSubInputValue(text: string): boolean;
  subInputBlur(): void;
  shellOpenExternal(url: string): Promise<void>;
  showNotification(body: string, clickFeatureCode?: string): void;
  copyText(text: string): boolean;
  isDarkColors(): boolean;
  getPluginLocalDataPath(): string;
  dbStorage: {
    setItem(key: string, value: unknown): void;
    getItem(key: string): unknown;
    removeItem(key: string): boolean;
  };
}

export interface HttpGetOptions {
  timeoutMs?: number;
  encoding?: 'utf-8' | 'gbk';
  accept?: string;
}

export interface HttpGetResponse {
  ok: boolean;
  status: number;
  text: string;
  url: string;
  elapsedMs: number;
  error?: string;
}

export interface PulseServices {
  cacheRead(key: string): unknown | null;
  cacheWrite(key: string, value: unknown): boolean;
  cacheClear(): boolean;
  cacheListKeys(): string[];
  httpGetText(url: string, options?: HttpGetOptions): Promise<HttpGetResponse>;
}

declare global {
  interface Window {
    utools?: UtoolsApi;
    services?: PulseServices;
  }
}

export {};
