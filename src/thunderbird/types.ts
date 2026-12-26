export interface ThunderbirdTab {
  id: number;
}

export interface ThunderbirdComposeDetails {
  subject?: string;
  body?: string;
  plainTextBody?: string;
  isPlainText?: boolean;
  to?: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
}

export interface ThunderbirdAttachment {
  id: number;
  name: string;
  size: number;
}

export interface ThunderbirdWindow {
  id?: number;
}

export interface ThunderbirdMessengerApi {
  compose: {
    onBeforeSend: {
      addListener(
        cb: (
          tab: ThunderbirdTab,
          details: ThunderbirdComposeDetails
        ) => Promise<{ cancel: boolean }> | { cancel: boolean }
      ): void;
    };
    listAttachments(tabId: number): Promise<ThunderbirdAttachment[]>;
  };
  windows: {
    create(createData: {
      type: 'popup';
      url: string;
      width: number;
      height: number;
      allowScriptsToClose?: boolean;
    }): Promise<ThunderbirdWindow>;
    onRemoved: {
      addListener(cb: (windowId: number) => void): void;
      removeListener(cb: (windowId: number) => void): void;
    };
  };
  runtime: {
    getURL(path: string): string;
    sendMessage(message: unknown): Promise<unknown>;
    onMessage: {
      addListener(
        cb: (
          message: unknown,
          sender: unknown
        ) => Promise<unknown> | unknown
      ): void;
    };
  };
}
