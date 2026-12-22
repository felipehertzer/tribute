import { addHandler, debounce, isElement, isNode } from './helpers';
import type { ITribute } from './type';

class TributeMenuEvents<T extends {}> {
  removers: (() => void)[];
  tribute: ITribute<T>;

  constructor(tribute: ITribute<T>) {
    this.tribute = tribute;
    this.removers = [];
  }

  bind(_menu: EventTarget) {
    const hideMenu = debounce(
      () => {
        if (this.tribute.isActive) {
          this.tribute.hideMenu();
        }
      },
      10,
      false,
    );

    const doc = this.tribute.range.getDocument();
    this.removers.push(addHandler(doc, 'mousedown', (event: Event) => this.click(event), false));
    const view = this.tribute.range.getWindow();
    this.removers.push(addHandler(view, 'resize', hideMenu));

    if (this.tribute.closeOnScroll === true) {
      this.removers.push(addHandler(view, 'scroll', hideMenu));
    } else if (this.tribute.closeOnScroll !== false) {
      this.removers.push(addHandler(this.tribute.closeOnScroll, 'scroll', hideMenu, false));
    } else {
      // The menu is placed against the viewport, so it follows the caret when the page or any box around it scrolls.
      this.removers.push(addHandler(doc, 'scroll', (event: Event) => this.scroll(event), true));
    }
  }

  unbind(_menu: EventTarget) {
    for (const remover of this.removers) {
      remover();
    }
    this.removers = [];
  }

  scroll(event: Event) {
    const tribute = this.tribute;
    if (!tribute.isActive || !tribute.current.element) return;
    if (isNode(event.target) && tribute.menu.element?.contains(event.target)) return;

    tribute.range.positionMenuAtCaret(false);
  }

  click(event: Event) {
    const element = event.target;
    const tribute = this.tribute;
    if (!tribute.current || !isElement(element)) return;

    if (tribute.menu.element?.contains(element)) {
      event.preventDefault();
      event.stopPropagation();

      const li = element.closest('li');
      if (!li) return;

      if (li.getAttribute('data-disabled') === 'true') {
        return;
      }
      if (tribute.current.filteredItems?.length === 0) {
        li.setAttribute('data-index', '-1');
      }

      const index = li.getAttribute('data-index');
      if (index !== null) {
        tribute.current.selectItemAtIndex(index, event);
      }
      tribute.hideMenu();

      // TODO: should fire with externalTrigger and target is outside of menu
    } else if (tribute.current.externalTrigger) {
      tribute.current.externalTrigger = false;
    } else if (tribute.current.element && !tribute.current.externalTrigger) {
      setTimeout(() => tribute.hideMenu());
    }
  }
}

export default TributeMenuEvents;
