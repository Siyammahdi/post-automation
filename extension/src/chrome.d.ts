declare namespace chrome.storage {
  interface StorageArea {
    get(keys?: string | string[] | Record<string, unknown> | null): Promise<Record<string, unknown>>;
    set(items: Record<string, unknown>): Promise<void>;
    remove(keys: string | string[]): Promise<void>;
  }

  const local: StorageArea;
}

declare namespace chrome.runtime {
  interface MessageSender {
    id?: string;
    url?: string;
    origin?: string;
    tab?: {
      id?: number;
      url?: string;
    };
  }

  interface EventListener<T extends (...args: never[]) => unknown> {
    addListener(callback: T): void;
  }

  function sendMessage(message: unknown): Promise<unknown>;

  const onMessage: EventListener<
    (
      message: unknown,
      sender: MessageSender,
      sendResponse: (response?: unknown) => void
    ) => boolean | void
  >;

  const onInstalled: EventListener<() => void>;
  const onStartup: EventListener<() => void>;
}

declare namespace chrome.tabs {
  interface CreateProperties {
    url?: string;
    active?: boolean;
  }

  interface Tab {
    id?: number;
    url?: string;
  }

  function create(createProperties: CreateProperties): Promise<Tab>;
  function query(queryInfo: { url?: string | string[] }): Promise<Tab[]>;
}

declare namespace chrome.scripting {
  interface InjectionTarget {
    tabId: number;
    allFrames?: boolean;
  }

  interface InjectionResult<T = unknown> {
    frameId: number;
    result?: T;
  }

  interface ScriptInjection<Args extends unknown[], Result> {
    target: InjectionTarget;
    func?: (...args: Args) => Result;
    files?: string[];
    args?: Args;
    world?: "ISOLATED" | "MAIN";
  }

  function executeScript<Args extends unknown[], Result>(
    injection: ScriptInjection<Args, Result>
  ): Promise<InjectionResult<Awaited<Result>>[]>;
}

declare namespace chrome.debugger {
  interface Debuggee {
    tabId?: number;
  }

  function attach(target: Debuggee, requiredVersion: string): Promise<void>;
  function detach(target: Debuggee): Promise<void>;
  function sendCommand(
    target: Debuggee,
    method: string,
    commandParams?: Record<string, unknown>
  ): Promise<unknown>;
}

declare function importScripts(...urls: string[]): void;
