import type { JQueryLike } from './type';

export function addHandler(element: EventTarget, ...args: [string, (event: Event) => void, boolean?]) {
  element.addEventListener(...args);
  return () => element.removeEventListener(...args);
}

// An iframe's elements and events are of its own window's classes, so `instanceof` with this window's is false for them:
// these look at what the value has instead.
export function isNode(value: unknown): value is Node {
  return typeof value === 'object' && value !== null && 'nodeType' in value;
}

export function isElement(value: unknown): value is HTMLElement {
  return isNode(value) && value.nodeType === Node.ELEMENT_NODE;
}

/** Whether a key event names its key: the ones a browser sends as it fills in a saved value don't. */
export function isKeyboardEvent(event: Event): event is KeyboardEvent {
  return 'key' in event;
}

export function isNotTextAreaOrInput(element: HTMLElement) {
  return element.nodeName !== 'INPUT' && element.nodeName !== 'TEXTAREA';
}

export function isTextAreaOrInput(element: unknown): element is HTMLInputElement | HTMLTextAreaElement {
  return isElement(element) && !isNotTextAreaOrInput(element);
}

export function isKeyOfObject<T extends object>(key: string | number | symbol, obj: T | undefined): key is keyof T {
  if (!obj) return false;

  return key in obj;
}

export function debounce<F extends (...args: unknown[]) => void>(func: F, wait: number, immediate = false) {
  let timeout: ReturnType<typeof setTimeout> | null;
  return function (this: ThisParameterType<F>, ...args: Parameters<F>) {
    const later = () => {
      timeout = null;
      if (!immediate) func.apply(this, args);
    };
    const callNow = immediate && !timeout;
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(later, wait);
    if (callNow) func.apply(this, args);
  };
}

export function isJQuery<T extends HTMLElement>(element: unknown): element is JQueryLike<T> {
  if (typeof element !== 'object' || element == null) {
    return false;
  }
  return 'jquery' in element && typeof element.jquery !== 'undefined' && 'get' in element && typeof element.get === 'function';
}

type Compact<T> = {
  [P in keyof T]?: Exclude<T[P], undefined>;
};

export function compactObject<T extends Record<string, unknown>>(args: T): Compact<T> {
  const compactArgs: Partial<T> = {};
  for (const key of Object.keys(args) as (keyof T)[]) {
    const value = args[key];
    if (value !== undefined) {
      compactArgs[key] = value;
    }
  }

  return compactArgs as Compact<T>;
}
