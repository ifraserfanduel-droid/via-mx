export type LiveHandlers<T> = {
  /** Adds a handler and returns the function that removes only that one. */
  register: (handler: T) => () => void;
  current: () => T | null;
};

/**
 * Tracks every mounted screen that can handle a request, newest last. Android can overlap two
 * copies of the app's screen, so one of them shutting down must never disconnect the other.
 */
export function createLiveHandlers<T>(): LiveHandlers<T> {
  let handlers: T[] = [];
  return {
    register: (handler) => {
      handlers = [...handlers, handler];
      return () => {
        handlers = handlers.filter((other) => other !== handler);
      };
    },
    current: () => handlers.at(-1) ?? null,
  };
}
