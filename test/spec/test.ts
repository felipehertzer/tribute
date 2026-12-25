import { expect } from 'vitest';
import { userEvent } from 'vitest/browser';

import Tribute from '../../src/index';
import bigList from './utils/bigList.json' with { type: 'json' };

import { clearDom, createDomElement, fillIn, press, simulateElementScroll, simulateMouseClick } from './utils/dom-helpers';

import { attachTribute, detachTribute } from './utils/tribute-helpers';

const delay = (ms = 0) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const placeCaretAtEnd = (element: HTMLElement) => {
  element.focus();
  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
    const end = element.value.length;
    element.setSelectionRange(end, end);
    return;
  }

  const range = document.createRange();
  range.selectNodeContents(element);
  range.collapse(false);

  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
};

describe('Tribute instantiation', () => {
  it('should not error in the base case from the README', () => {
    const options = [
      { key: 'Phil Heartman', value: 'pheartman' },
      { key: 'Gordon Ramsey', value: 'gramsey' },
    ];
    const tribute = new Tribute({
      values: options,
    });

    expect(tribute.collection[0].values).to.equal(options);
  });
});

describe('Tribute @mentions cases', () => {
  afterEach(() => {
    clearDom();
  });

  ['text', 'contenteditable'].forEach((elementType) => {
    ['@', '$('].forEach((trigger) => {
      it(`when values key is predefined array. For : ${elementType} / ${trigger}`, async () => {
        const input = createDomElement(elementType);

        const collectionObject = {
          trigger: trigger,
          selectTemplate: function (item) {
            if (typeof item === 'undefined') return null;
            if (Tribute.isContentEditable(this.current.element)) {
              return `<span contenteditable="false"><a href="http://zurb.com" target="_blank" title="${item.original.email}">${item.original.value}</a></span>`;
            }

            return trigger + item.original.value;
          },
          values: [
            {
              key: 'Jordan Humphreys',
              value: 'Jordan Humphreys',
              email: 'getstarted@zurb.com',
            },
            {
              key: 'Sir Walter Riley',
              value: 'Sir Walter Riley',
              email: 'getstarted+riley@zurb.com',
            },
          ],
        };

        const tribute = attachTribute(collectionObject, input.id);

        await fillIn(input, ` ${trigger}`);
        let popupList = document.querySelectorAll('.tribute-container > ul > li');
        expect(popupList.length).to.equal(2);
        simulateMouseClick(popupList[0]); // click on Jordan Humphreys

        if (elementType === 'text') {
          expect(input.value).to.equal(` ${trigger}Jordan Humphreys `);
        } else if (elementType === 'contenteditable') {
          expect(input.innerHTML).to.equal(
            '&nbsp;<span contenteditable="false"><a href="http://zurb.com" target="_blank" title="getstarted@zurb.com">Jordan Humphreys</a></span>&nbsp;',
          );
        }

        await fillIn(input, ` ${trigger}sir`);
        popupList = document.querySelectorAll('.tribute-container > ul > li');
        expect(popupList.length).to.equal(1);

        detachTribute(tribute, input.id);
      });

      it(`when values array is large and menuItemLimit is set. For : ${elementType} / ${trigger}`, async () => {
        const input = createDomElement(elementType);

        const collectionObject = {
          trigger: trigger,
          menuItemLimit: 25,
          selectTemplate: function (item) {
            if (typeof item === 'undefined') return null;
            if (Tribute.isContentEditable(this.current.element)) {
              return `<span contenteditable="false"><a href="http://zurb.com" target="_blank" title="${item.original.email}">${item.original.value}</a></span>`;
            }

            return trigger + item.original.value;
          },
          values: bigList,
        };

        const tribute = attachTribute(collectionObject, input.id);

        await fillIn(input, ` ${trigger}`);
        let popupList = document.querySelectorAll('.tribute-container > ul > li');
        expect(popupList.length).to.equal(25);

        await fillIn(input, ` ${trigger}an`);
        popupList = document.querySelectorAll('.tribute-container > ul > li');
        expect(popupList.length).to.equal(25);

        detachTribute(tribute, input.id);
      });

      it('should add itemClass to list items when set it config', async () => {
        const input = createDomElement(elementType);

        const collectionObject = {
          trigger: trigger,
          itemClass: 'mention-list-item',
          selectClass: 'mention-selected',
          values: [
            {
              key: 'Jordan Humphreys',
              value: 'Jordan Humphreys',
              email: 'getstarted@zurb.com',
            },
            {
              key: 'Sir Walter Riley',
              value: 'Sir Walter Riley',
              email: 'getstarted+riley@zurb.com',
            },
          ],
        };

        const tribute = attachTribute(collectionObject, input.id);

        await fillIn(input, ` ${trigger}`);
        const popupList = document.querySelectorAll('.tribute-container > ul > li');
        expect(popupList.length).to.equal(2);

        expect(popupList[0].className).to.equal('mention-list-item mention-selected');
        expect(popupList[1].className).to.equal('mention-list-item');

        detachTribute(tribute, input.id);
      });
    });
  });
});

describe('Tribute trigger activation', () => {
  afterEach(() => {
    clearDom();
  });

  const mergeTagCollection = {
    trigger: '|',
    allowSpaces: true,
    searchOpts: { skip: true },
    values: [
      { key: 'Preferred Name', value: 'Preferred Name' },
      { key: 'Publication', value: 'Publication' },
    ],
  };

  it('opens the menu when the trigger is typed at the caret', async () => {
    const input = createDomElement();
    const tribute = attachTribute(mergeTagCollection, input.id);

    await fillIn(input, '|');

    const popupList = document.querySelectorAll('.tribute-container > ul > li');
    expect(popupList.length).to.equal(2);

    detachTribute(tribute, input.id);
  });

  it('does not reopen from an existing merge tag trigger when typing later in an input', async () => {
    const input = createDomElement();
    input.value = 'Hi |Preferred Name| ';
    placeCaretAtEnd(input);

    const tribute = attachTribute(mergeTagCollection, input.id);
    await fillIn(input, 'x');

    const popupList = document.querySelectorAll('.tribute-container > ul > li');
    expect(popupList.length).to.equal(0);
    expect(tribute.isActive).to.equal(false);

    detachTribute(tribute, input.id);
  });

  it('does not reopen from an existing merge tag trigger when typing later in contenteditable', async () => {
    const input = createDomElement('contenteditable');
    input.innerHTML = 'Hi <span contenteditable="false">|Preferred Name|</span> ';

    const tribute = attachTribute(mergeTagCollection, input.id);
    placeCaretAtEnd(input);
    await fillIn(input, 'x');

    const popupList = document.querySelectorAll('.tribute-container > ul > li');
    expect(popupList.length).to.equal(0);
    expect(tribute.isActive).to.equal(false);

    detachTribute(tribute, input.id);
  });
});

describe('Tribute autocomplete mode cases', () => {
  afterEach(() => {
    clearDom();
  });

  ['text', 'contenteditable'].forEach((elementType) => {
    it(`when values key with autocompleteSeparator option. For : ${elementType}`, async () => {
      const input = createDomElement(elementType);

      const collectionObject = {
        selectTemplate: (item) => item.original.value,
        autocompleteMode: true,
        autocompleteSeparator: new RegExp(/-|\+/),
        values: [
          { key: 'Jordan Humphreys', value: 'Jordan Humphreys', email: 'getstarted@zurb.com' },
          { key: 'Sir Walter Riley', value: 'Sir Walter Riley', email: 'getstarted+riley@zurb.com' },
        ],
      };

      const tribute = attachTribute(collectionObject, input.id);

      await fillIn(input, '+J');
      let popupList = document.querySelectorAll('.tribute-container > ul > li');
      expect(popupList.length).to.equal(1);
      simulateMouseClick(popupList[0]); // click on Jordan Humphreys

      if (elementType === 'text') {
        expect(input.value).to.equal('+Jordan Humphreys ');
      } else if (elementType === 'contenteditable') {
        expect(input.innerText).to.equal('+Jordan Humphreys ');
      }

      await fillIn(input, ' Si');
      popupList = document.querySelectorAll('.tribute-container > ul > li');
      expect(popupList.length).to.equal(1);

      detachTribute(tribute, input.id);
    });
  });

  ['text', 'contenteditable'].forEach((elementType) => {
    it(`when values key is predefined array. For : ${elementType}`, async () => {
      const input = createDomElement(elementType);

      const collectionObject = {
        selectTemplate: (item) => item.original.value,
        autocompleteMode: true,
        values: [
          {
            key: 'Jordan Humphreys',
            value: 'Jordan Humphreys',
            email: 'getstarted@zurb.com',
          },
          {
            key: 'Sir Walter Riley',
            value: 'Sir Walter Riley',
            email: 'getstarted+riley@zurb.com',
          },
        ],
      };

      const tribute = attachTribute(collectionObject, input.id);

      await fillIn(input, ' J');
      let popupList = document.querySelectorAll('.tribute-container > ul > li');
      expect(popupList.length).to.equal(1);
      simulateMouseClick(popupList[0]); // click on Jordan Humphreys

      if (elementType === 'text') {
        expect(input.value).to.equal(' Jordan Humphreys ');
      } else if (elementType === 'contenteditable') {
        // surrounded by nbsp, not spaces
        expect(input.innerText).to.equal(' Jordan Humphreys ');
      }

      await fillIn(input, ' Si');
      popupList = document.querySelectorAll('.tribute-container > ul > li');
      expect(popupList.length).to.equal(1);

      detachTribute(tribute, input.id);
    });
  });

  ['text', 'contenteditable'].forEach((elementType) => {
    it(`when values key is a function. For : ${elementType}`, async () => {
      const input = createDomElement(elementType);

      const collectionObject = {
        autocompleteMode: true,
        selectClass: 'sample-highlight',

        noMatchTemplate: function () {
          this.hideMenu();
        },

        selectTemplate: function (item) {
          if (typeof item === 'undefined') return null;
          if (Tribute.isContentEditable(this.current.element)) {
            return `&nbsp;<a contenteditable=false>${item.original.value}</a>`;
          }

          return item.original.value;
        },

        values: (text, cb) => {
          searchFn(text, (users) => cb(users));
        },
      };

      function searchFn(text, cb) {
        if (text === 'a') {
          cb([
            { key: 'Alabama', value: 'Alabama' },
            { key: 'Alaska', value: 'Alaska' },
            { key: 'Arizona', value: 'Arizona' },
            { key: 'Arkansas', value: 'Arkansas' },
          ]);
        } else if (text === 'c') {
          cb([
            { key: 'California', value: 'California' },
            { key: 'Colorado', value: 'Colorado' },
          ]);
        } else {
          cb([]);
        }
      }

      const tribute = attachTribute(collectionObject, input.id);

      await fillIn(input, ' a');
      let popupList = document.querySelectorAll('.tribute-container > ul > li');
      expect(popupList.length).to.equal(4);
      simulateMouseClick(popupList[0]);

      if (elementType === 'text') {
        expect(input.value).to.equal(' Alabama ');
      } else if (elementType === 'contenteditable') {
        // The first letter is nbsp
        expect(input.innerText).to.equal('  Alabama ');
      }

      await fillIn(input, ' c');
      popupList = document.querySelectorAll('.tribute-container > ul > li');
      expect(popupList.length).to.equal(2);
      simulateMouseClick(popupList[1]);

      if (elementType === 'text') {
        expect(input.value).to.equal(' Alabama  Colorado ');
      } else if (elementType === 'contenteditable') {
        // The first letter is nbsp
        expect(input.innerText).to.equal('  Alabama   Colorado ');
      }

      await fillIn(input, ' none');
      const popupListWrapper = document.querySelector('.tribute-container');
      expect(popupListWrapper.style.display).to.equal('none');

      detachTribute(tribute, input.id);
    });
  });

  ['contenteditable'].forEach((elementType) => {
    it('should work with newlines', async () => {
      const input = createDomElement(elementType);

      const collectionObject = {
        selectTemplate: (item) => item.original.value,
        autocompleteMode: true,
        values: [
          {
            key: 'Jordan Humphreys',
            value: 'Jordan Humphreys',
            email: 'getstarted@zurb.com',
          },
          {
            key: 'Sir Walter Riley',
            value: 'Sir Walter Riley',
            email: 'getstarted+riley@zurb.com',
          },
        ],
      };

      const tribute = attachTribute(collectionObject, input.id);
      await fillIn(input, 'random{newline}J');
      const popupList = document.querySelectorAll('.tribute-container > ul > li');
      expect(popupList.length).to.equal(1);
      detachTribute(tribute, input.id);
    });
  });
});

describe('When Tribute searchOpts.skip', () => {
  afterEach(() => {
    clearDom();
  });

  it('should skip local filtering and display all items', async () => {
    const input = createDomElement();

    const collectionObject = {
      searchOpts: { skip: true },
      noMatchTemplate: function () {
        this.hideMenu();
      },
      selectTemplate: (item) => item.original.value,
      values: [
        { key: 'Tributação e Divisas', value: 'Tributação e Divisas' },
        { key: 'Tributação e Impostos', value: 'Tributação e Impostos' },
        { key: 'Tributação e Taxas', value: 'Tributação e Taxas' },
      ],
    };

    const tribute = attachTribute(collectionObject, input.id);
    await fillIn(input, '@random-text');

    const popupList = document.querySelectorAll('.tribute-container > ul > li');
    expect(popupList.length).to.equal(3);

    detachTribute(tribute, input.id);
  });
});

describe('Tribute NoMatchTemplate cases', () => {
  afterEach(() => {
    clearDom();
  });

  it('should display template when specified as text', async () => {
    const input = createDomElement();

    const collectionObject = {
      noMatchTemplate: 'testcase',
      selectTemplate: (item) => item.original.value,
      values: [
        {
          key: 'Jordan Humphreys',
          value: 'Jordan Humphreys',
          email: 'getstarted@zurb.com',
        },
        {
          key: 'Sir Walter Riley',
          value: 'Sir Walter Riley',
          email: 'getstarted+riley@zurb.com',
        },
      ],
    };

    const tribute = attachTribute(collectionObject, input.id);
    await fillIn(input, '@random-text');

    const containerDiv = document.getElementsByClassName('tribute-container')[0];
    expect(containerDiv.innerText).to.equal('testcase');

    detachTribute(tribute, input.id);
  });

  it('should display template when specified as function', async () => {
    const input = createDomElement();

    const collectionObject = {
      noMatchTemplate: () => 'testcase',
      selectTemplate: (item) => item.original.value,
      values: [
        {
          key: 'Jordan Humphreys',
          value: 'Jordan Humphreys',
          email: 'getstarted@zurb.com',
        },
        {
          key: 'Sir Walter Riley',
          value: 'Sir Walter Riley',
          email: 'getstarted+riley@zurb.com',
        },
      ],
    };

    const tribute = attachTribute(collectionObject, input.id);
    await fillIn(input, '@random-text');

    const containerDiv = document.getElementsByClassName('tribute-container')[0];
    expect(containerDiv.innerText).to.equal('testcase');

    detachTribute(tribute, input.id);
  });

  it('should display no menu container when text is empty', async () => {
    const input = createDomElement();

    const collectionObject = {
      noMatchTemplate: '',
      selectTemplate: (item) => item.original.value,
      values: [
        {
          key: 'Jordan Humphreys',
          value: 'Jordan Humphreys',
          email: 'getstarted@zurb.com',
        },
        {
          key: 'Sir Walter Riley',
          value: 'Sir Walter Riley',
          email: 'getstarted+riley@zurb.com',
        },
      ],
    };

    const tribute = attachTribute(collectionObject, input.id);
    await fillIn(input, '@random-text');

    const popupListWrapper = document.querySelector('.tribute-container');
    expect(popupListWrapper.style.display).to.equal('none');

    detachTribute(tribute, input.id);
  });

  it('should display no menu when function returns empty string', async () => {
    const input = createDomElement();

    const collectionObject = {
      noMatchTemplate: () => '',
      selectTemplate: (item) => item.original.value,
      values: [
        {
          key: 'Jordan Humphreys',
          value: 'Jordan Humphreys',
          email: 'getstarted@zurb.com',
        },
        {
          key: 'Sir Walter Riley',
          value: 'Sir Walter Riley',
          email: 'getstarted+riley@zurb.com',
        },
      ],
    };

    const tribute = attachTribute(collectionObject, input.id);
    await fillIn(input, '@random-text');

    const popupListWrapper = document.querySelector('.tribute-container');
    expect(popupListWrapper.style.display).to.equal('none');

    detachTribute(tribute, input.id);
  });

  it('should display no menu container when text is empty with collection', async () => {
    const input = createDomElement();

    const collectionObject = {
      noMatchTemplate: '',
      collection: [
        {
          trigger: '@',
          values: [
            {
              key: 'Jordan Humphreys',
              value: 'Jordan Humphreys',
              email: 'getstarted@zurb.com',
            },
          ],
        },
        {
          trigger: '#',
          values: [
            {
              key: 'Sir Walter Riley',
              value: 'Sir Walter Riley',
              email: 'getstarted+riley@zurb.com',
            },
          ],
        },
      ],
    };

    const tribute = attachTribute(collectionObject, input.id);
    await fillIn(input, '@random-text');

    const popupListWrapper = document.querySelector('.tribute-container');
    expect(popupListWrapper.style.display).to.equal('none');

    detachTribute(tribute, input.id);
  });

  it('should display no menu when function returns empty string with collection', async () => {
    const input = createDomElement();

    const collectionObject = {
      noMatchTemplate: () => '',
      collection: [
        {
          trigger: '@',
          values: [
            {
              key: 'Jordan Humphreys',
              value: 'Jordan Humphreys',
              email: 'getstarted@zurb.com',
            },
          ],
        },
        {
          trigger: '#',
          values: [
            {
              key: 'Sir Walter Riley',
              value: 'Sir Walter Riley',
              email: 'getstarted+riley@zurb.com',
            },
          ],
        },
      ],
    };

    const tribute = attachTribute(collectionObject, input.id);
    await fillIn(input, '@random-text');

    const popupListWrapper = document.querySelector('.tribute-container');
    expect(popupListWrapper.style.display).to.equal('none');

    detachTribute(tribute, input.id);
  });

  it('should display indivisual messages when a template set in each collection', async () => {
    const input = createDomElement();

    const collectionObject = {
      collection: [
        {
          trigger: '@',
          noMatchTemplate: 'template 1',
          values: [
            {
              key: 'Jordan Humphreys',
              value: 'Jordan Humphreys',
              email: 'getstarted@zurb.com',
            },
          ],
        },
        {
          trigger: '#',
          noMatchTemplate: 'template 2',
          values: [
            {
              key: 'Sir Walter Riley',
              value: 'Sir Walter Riley',
              email: 'getstarted+riley@zurb.com',
            },
          ],
        },
      ],
      selectTemplate: (item) => item.original.value,
    };
    const tribute = attachTribute(collectionObject, input.id);
    await fillIn(input, '@random-text');

    const containerDiv = document.getElementsByClassName('tribute-container')[0];
    expect(containerDiv.innerText).to.equal('template 1');

    detachTribute(tribute, input.id);
  });
});

describe('Tribute menu positioning', () => {
  afterEach(() => {
    clearDom();
  });

  async function checkPosition(collectionObject, input) {
    const bottomContent = document.createElement('div');
    bottomContent.style = 'background: blue; height: 400px; width: 10px;';
    document.body.appendChild(bottomContent);

    const inputRect = input.getBoundingClientRect();
    const _inputX = inputRect.x;
    const _inputY = inputRect.y;

    const tribute = attachTribute(collectionObject, input.id);
    await fillIn(input, '@');

    const popupListWrapper = document.querySelector('.tribute-container');
    const menuRect = popupListWrapper.getBoundingClientRect();
    const menuX = menuRect.x;
    const menuY = menuRect.y;

    detachTribute(tribute, input.id);
    bottomContent.remove();
    clearDom();
    return { x: menuX, y: menuY };
  }

  it('should display a container menu in the same position when menuContainer is specified on an input as when the menuContainer is the body', async () => {
    let input = createDomElement();
    const container = input.parentElement;
    container.style = 'position: relative;';
    const { x: specifiedX, y: specifiedY } = await checkPosition(
      {
        menuContainer: container,
        values: [
          {
            key: 'Jordan Humphreys',
            value: 'Jordan Humphreys',
            email: 'getstarted@zurb.com',
          },
          {
            key: 'Sir Walter Riley',
            value: 'Sir Walter Riley',
            email: 'getstarted+riley@zurb.com',
          },
        ],
      },
      input,
    );

    input = createDomElement();
    const { x: unspecifiedX, y: unspecifiedY } = await checkPosition(
      {
        values: [
          {
            key: 'Jordan Humphreys',
            value: 'Jordan Humphreys',
            email: 'getstarted@zurb.com',
          },
          {
            key: 'Sir Walter Riley',
            value: 'Sir Walter Riley',
            email: 'getstarted+riley@zurb.com',
          },
        ],
      },
      input,
    );

    expect(unspecifiedY).to.equal(specifiedY);
    expect(unspecifiedX).to.equal(specifiedX);
  });

  it('should display a container menu in the same position when menuContainer is specified on an contenteditable as when the menuContainer is the body', async () => {
    let input = createDomElement('contenteditable');
    const container = input.parentElement;
    container.style = 'position: relative;';
    const { x: specifiedX, y: specifiedY } = await checkPosition(
      {
        menuContainer: container,
        values: [
          {
            key: 'Jordan Humphreys',
            value: 'Jordan Humphreys',
            email: 'getstarted@zurb.com',
          },
          {
            key: 'Sir Walter Riley',
            value: 'Sir Walter Riley',
            email: 'getstarted+riley@zurb.com',
          },
        ],
      },
      input,
    );

    input = createDomElement('contenteditable');
    const { x: unspecifiedX, y: unspecifiedY } = await checkPosition(
      {
        values: [
          {
            key: 'Jordan Humphreys',
            value: 'Jordan Humphreys',
            email: 'getstarted@zurb.com',
          },
          {
            key: 'Sir Walter Riley',
            value: 'Sir Walter Riley',
            email: 'getstarted+riley@zurb.com',
          },
        ],
      },
      input,
    );

    expect(unspecifiedY).to.equal(specifiedY);
    expect(unspecifiedX).to.equal(specifiedX);
  });
});

describe('Multi-char tests', () => {
  afterEach(() => {
    clearDom();
  });

  it('should display no menu when only first char of multi-char trigger is used', async () => {
    const input = createDomElement();

    const collectionObject = {
      trigger: '$(',
      selectTemplate: (item) => item.original.value,
      values: [
        {
          key: 'Jordan Humphreys',
          value: 'Jordan Humphreys',
          email: 'getstarted@zurb.com',
        },
        {
          key: 'Sir Walter Riley',
          value: 'Sir Walter Riley',
          email: 'getstarted+riley@zurb.com',
        },
      ],
    };

    const tribute = attachTribute(collectionObject, input.id);
    await fillIn(input, ' $');

    const popupListWrapper = document.querySelector('.tribute-container');
    expect(popupListWrapper).to.equal(null);

    detachTribute(tribute, input.id);
  });

  describe('Tribute events', () => {
    afterEach(() => {
      clearDom();
    });

    it('should raise tribute-active-true', async () => {
      const input = createDomElement();

      let called = false;
      const eventSpy = () => {
        called = true;
      };
      input.addEventListener('tribute-active-true', eventSpy);

      const collectionObject = {
        noMatchTemplate: function () {
          this.hideMenu();
        },
        selectTemplate: (item) => item.original.value,
        values: [
          { key: 'Tributação e Divisas', value: 'Tributação e Divisas' },
          { key: 'Tributação e Impostos', value: 'Tributação e Impostos' },
          { key: 'Tributação e Taxas', value: 'Tributação e Taxas' },
        ],
      };

      const tribute = attachTribute(collectionObject, input.id);
      await fillIn(input, '@random-text');

      const _popupList = document.querySelectorAll('.tribute-container > ul > li');
      expect(called).to.be.true;

      detachTribute(tribute, input.id);
    });

    it('should raise tribute-active-false', async () => {
      const input = createDomElement();

      let called = false;
      const eventSpy = () => {
        called = true;
      };
      input.addEventListener('tribute-active-false', eventSpy);

      const collectionObject = {
        noMatchTemplate: () => '',
        selectTemplate: (item) => item.original.value,
        values: [
          { key: 'Tributação e Divisas', value: 'Tributação e Divisas' },
          { key: 'Tributação e Impostos', value: 'Tributação e Impostos' },
          { key: 'Tributação e Taxas', value: 'Tributação e Taxas' },
        ],
      };

      const tribute = attachTribute(collectionObject, input.id);
      await fillIn(input, '@random-text');

      const _popupList = document.querySelectorAll('.tribute-container > ul > li');
      expect(called).to.be.true;

      detachTribute(tribute, input.id);
    });
  });
});

describe('Tribute loadingItemTemplate', () => {
  afterEach(() => {
    clearDom();
  });

  ['text', 'contenteditable'].forEach((elementType) => {
    it(`Shows loading item template. For : ${elementType}`, async () => {
      const input = createDomElement(elementType);

      const collectionObject = {
        loadingItemTemplate: '<div class="loading">Loading</div>',
        values: (_, cb) => {
          setTimeout(
            () =>
              cb([
                {
                  key: 'Jordan Humphreys',
                  value: 'Jordan Humphreys',
                  email: 'getstarted@zurb.com',
                },
                {
                  key: 'Sir Walter Riley',
                  value: 'Sir Walter Riley',
                  email: 'getstarted+riley@zurb.com',
                },
              ]),
            500,
          );
        },
      };

      const tribute = attachTribute(collectionObject, input.id);

      await fillIn(input, '@J');

      const loadingItemTemplate = document.querySelectorAll('.loading');
      expect(loadingItemTemplate.length).to.equal(1);

      await delay(600);
      const popupList = document.querySelectorAll('.tribute-container > ul > li');
      expect(popupList.length).to.equal(1);
      detachTribute(tribute, input.id);
    });
  });
});

describe('Tribute disabled items cases', () => {
  afterEach(() => {
    clearDom();
  });

  it('should prevent selecting disabled items with the mouse', async () => {
    const input = createDomElement();

    const collectionObject = {
      selectTemplate: (item) => item.original.value,
      values: [
        { key: 'First item', value: 'First item' },
        { key: 'Second item (disabled)', value: 'Second item (disabled)', disabled: true },
        { key: 'Third item', value: 'Third item' },
      ],
    };

    const _tribute = attachTribute(collectionObject, input.id);
    await fillIn(input, '@');

    const popupList = document.querySelectorAll('.tribute-container > ul > li');
    simulateMouseClick(popupList[1]);
    expect(input.value).to.equal('@');
  });

  it('should select the highlighted item before the next key is handled', async () => {
    const input = createDomElement();

    const collectionObject = {
      selectTemplate: (item) => item.original.value,
      values: [
        { key: 'First item', value: 'First item' },
        { key: 'Second item', value: 'Second item' },
      ],
    };

    const tribute = attachTribute(collectionObject, input.id);
    await fillIn(input, '@');

    // The browser can dispatch the next key before any timer runs: the selection must be in place already.
    input.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, code: 'Enter', key: 'Enter' }));
    expect(input.value).to.equal('First item ');
    expect(tribute.isActive).to.equal(false);

    detachTribute(tribute, input.id);
  });

  it('should prevent selecting disabled items with the keyboard', async () => {
    const input = createDomElement();

    const collectionObject = {
      selectTemplate: (item) => item.original.value,
      values: [
        { key: 'First item', value: 'First item' },
        { key: 'Second item (disabled)', value: 'Second item (disabled)', disabled: true },
        { key: 'Third item', value: 'Third item' },
      ],
    };

    const tribute = attachTribute(collectionObject, input.id);
    await fillIn(input, '@');

    //send down arrow
    await press('ArrowDown');

    //send enter
    await press('Enter');

    //The down arrow key navigation should have skipped the second so we should see
    //the third item in the text
    expect(input.value).to.equal('Third item ');

    //Now lets try again and test up arrow navigation
    await fillIn(input, '@');

    //send down arrow so we're on the 3rd item, then we can test the up arrow to go
    //back to the 1st
    await press('ArrowDown');

    //send up arrow
    await press('ArrowUp');

    //send enter
    await press('Enter');

    //The selection should have been on the first item when
    //we triggered enter, so the first item should be appended
    //to the existing text
    expect(input.value).to.equal('Third item First item ');

    detachTribute(tribute, input.id);
  });
});

describe('closeOnScroll tests', () => {
  afterEach(() => {
    clearDom();
  });

  it('Tribute should close when the window is scrolled', async () => {
    const input = createDomElement();

    const collectionObject = {
      trigger: '@',
      closeOnScroll: true,
      values: [
        { key: 'Jordan Humphreys', value: 'Jordan Humphreys', email: 'getstarted@zurb.com' },
        { key: 'Sir Walter Riley', value: 'Sir Walter Riley', email: 'getstarted+riley@zurb.com' },
      ],
    };

    const tribute = attachTribute(collectionObject, input.id);
    await fillIn(input, '@');

    expect(tribute.isActive).to.be.true;
    simulateElementScroll(window);

    await delay(50);
    expect(tribute.isActive).to.be.false;

    detachTribute(tribute, input.id);
  });

  it('Tribute should close when the container is scrolled', async () => {
    const input = createDomElement();
    const container = document.createElement('div');

    const collectionObject = {
      trigger: '@',
      closeOnScroll: container,
      values: [
        { key: 'Jordan Humphreys', value: 'Jordan Humphreys', email: 'getstarted@zurb.com' },
        { key: 'Sir Walter Riley', value: 'Sir Walter Riley', email: 'getstarted+riley@zurb.com' },
      ],
    };

    const tribute = attachTribute(collectionObject, input.id);
    await fillIn(input, '@');

    expect(tribute.isActive).to.be.true;
    simulateElementScroll(container);

    await delay(50);
    expect(tribute.isActive).to.be.false;

    detachTribute(tribute, input.id);
  });

  it('Tribute should not close when scrolled without the closeOnScroll set', async () => {
    const input = createDomElement();

    const collectionObject = {
      trigger: '@',
      values: [
        { key: 'Jordan Humphreys', value: 'Jordan Humphreys', email: 'getstarted@zurb.com' },
        { key: 'Sir Walter Riley', value: 'Sir Walter Riley', email: 'getstarted+riley@zurb.com' },
      ],
    };

    const tribute = attachTribute(collectionObject, input.id);
    await fillIn(input, '@');

    expect(tribute.isActive).to.be.true;
    simulateElementScroll(window);

    await delay(50);
    expect(tribute.isActive).to.be.true;

    detachTribute(tribute, input.id);
  });

  it('keeps the menu at the caret when a scroll container around the element scrolls', async () => {
    const input = createDomElement('contenteditable');
    const scroller = input.parentElement as HTMLElement;
    scroller.style.cssText = 'height: 200px; overflow: auto; padding-top: 60px;';
    const filler = document.createElement('div');
    filler.style.height = '1000px';
    scroller.appendChild(filler);

    const tribute = attachTribute({ values: people }, input.id);
    await fillIn(input, '@');

    const menu = document.querySelector('.tribute-container') as HTMLElement;
    const top = menu.getBoundingClientRect().top;
    scroller.scrollTop = 40;
    await delay(50);

    expect(tribute.isActive).to.be.true;
    expect(menu.getBoundingClientRect().top).to.be.closeTo(top - 40, 1);

    detachTribute(tribute, input.id);
  });

  it('keeps the menu at the caret when the page scrolls', async () => {
    const input = createDomElement('contenteditable');
    const filler = document.createElement('div');
    filler.style.height = '3000px';
    (input.parentElement as HTMLElement).appendChild(filler);

    const tribute = attachTribute({ values: people }, input.id);
    await fillIn(input, '@');

    const menu = document.querySelector('.tribute-container') as HTMLElement;
    const top = menu.getBoundingClientRect().top;
    window.scrollTo(0, 40);
    await delay(50);

    expect(tribute.isActive).to.be.true;
    expect(menu.getBoundingClientRect().top).to.be.closeTo(top - 40, 1);

    window.scrollTo(0, 0);
    detachTribute(tribute, input.id);
  });
});

const people = [
  { key: 'Jordan Humphreys', value: 'Jordan Humphreys' },
  { key: 'Sir Walter Riley', value: 'Sir Walter Riley' },
];

const menuItemTexts = () => Array.from(document.querySelectorAll('.tribute-container li'), (li) => li.textContent);

describe('Tribute values callbacks', () => {
  afterEach(() => {
    clearDom();
  });

  it('shows the results for the latest query when the responses come back out of order', async () => {
    const input = createDomElement();
    const callbacks = new Map<string, (items: typeof people) => void>();
    const tribute = attachTribute(
      {
        values: (text: string, cb: (items: typeof people) => void) => {
          callbacks.set(text, cb);
        },
      },
      input.id,
    );

    await fillIn(input, '@jo');
    callbacks.get('jo')?.([{ key: 'Jordan Humphreys', value: 'Jordan Humphreys' }]);
    callbacks.get('j')?.([{ key: 'Joe Stale', value: 'Joe Stale' }]);

    expect(menuItemTexts()).to.deep.equal(['Jordan Humphreys']);

    detachTribute(tribute, input.id);
  });

  it('ignores a response that comes back after its menu was closed', async () => {
    const input = createDomElement();
    let lateCallback: ((items: typeof people) => void) | undefined;
    const tribute = attachTribute(
      {
        collection: [
          {
            trigger: '@',
            values: (_text: string, cb: (items: typeof people) => void) => {
              lateCallback = cb;
            },
          },
          { trigger: '#', values: [{ key: 'Tag', value: 'Tag' }] },
        ],
      },
      input.id,
    );

    await fillIn(input, '@');
    await press('Escape');
    expect(tribute.isActive).to.be.false;

    await fillIn(input, ' #');
    expect(menuItemTexts()).to.deep.equal(['Tag']);

    lateCallback?.(people);
    expect(menuItemTexts()).to.deep.equal(['Tag']);

    await press('Enter');
    expect(input.value).to.equal('@ #Tag ');

    detachTribute(tribute, input.id);
  });
});

describe('Tribute on several elements', () => {
  afterEach(() => {
    clearDom();
  });

  it('keeps the other elements working when one is detached', async () => {
    const first = createDomElement('first');
    const second = createDomElement('second');
    const tribute = new Tribute({ values: people });
    tribute.attach([first, second]);

    await fillIn(first, '@');
    await press('Escape');
    tribute.detach(first);
    await delay(10);

    await fillIn(second, '@');
    const menu = document.querySelector('.tribute-container');
    expect(tribute.isActive).to.be.true;
    expect(menu?.isConnected).to.be.true;
    expect(menuItemTexts()).to.deep.equal(['Jordan Humphreys', 'Sir Walter Riley']);

    await press('Enter');
    expect(second.value).to.equal('@Jordan Humphreys ');

    tribute.detach(second);
    await delay(10);
    expect(document.querySelector('.tribute-container')).to.equal(null);
  });

  it('shows the menu again when an element is attached after the last one was detached', async () => {
    const first = createDomElement('first');
    const tribute = new Tribute({ values: people });
    tribute.attach(first);
    await fillIn(first, '@');
    await press('Escape');
    tribute.detach(first);
    await delay(10);

    const second = createDomElement('second');
    tribute.attach(second);
    await fillIn(second, '@');

    expect(document.querySelector('.tribute-container')?.isConnected).to.be.true;
    expect(menuItemTexts()).to.deep.equal(['Jordan Humphreys', 'Sir Walter Riley']);

    tribute.detach(second);
  });
});

describe('Tribute disabled items and the pointer', () => {
  afterEach(() => {
    clearDom();
  });

  it('does not select a disabled item the pointer moved over', async () => {
    const input = createDomElement();
    const tribute = attachTribute(
      {
        selectTemplate: (item) => item.original.value,
        values: [
          { key: 'First item', value: 'First item' },
          { key: 'Second item (disabled)', value: 'Second item (disabled)', disabled: true },
        ],
      },
      input.id,
    );
    await fillIn(input, '@');

    const disabled = document.querySelectorAll('.tribute-container li')[1] as HTMLElement;
    disabled.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, movementY: 1 }));
    await press('Enter');

    expect(input.value).to.equal('First item ');

    detachTribute(tribute, input.id);
  });
});

describe('Tribute textarea menu position', () => {
  afterEach(() => {
    clearDom();
  });

  it('places the menu at the trigger, measured in the textarea font, when the trigger is near the end of a line', async () => {
    const wrapper = document.createElement('div');
    wrapper.id = 'tribute-wrapper-div';
    const textarea = document.createElement('textarea');
    textarea.id = 'tribute-textarea';
    textarea.style.cssText = 'width: 200px; height: 120px; font: 16px/20px monospace; padding: 0; border: 0; resize: none;';
    wrapper.appendChild(textarea);
    document.body.appendChild(wrapper);

    const tribute = attachTribute({ values: people }, textarea.id);
    await fillIn(textarea, 'aaaaaaaaaaaaaaaa @');

    // The trigger is the 18th monospace character, still on the first line.
    const rect = textarea.getBoundingClientRect();
    const context = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;
    context.font = getComputedStyle(textarea).font;
    const triggerLeft = rect.left + 17 * context.measureText('a').width;

    const menu = (document.querySelector('.tribute-container') as HTMLElement).getBoundingClientRect();
    expect(menu.left).to.be.closeTo(triggerLeft, 1);
    expect(menu.top).to.be.closeTo(rect.top + 20, 3);

    detachTribute(tribute, textarea.id);
  });
});

describe('Tribute Enter on the no-match menu', () => {
  afterEach(() => {
    clearDom();
  });

  it('starts the new line and closes the menu', async () => {
    const input = createDomElement('contenteditable');
    const tribute = attachTribute({ noMatchTemplate: 'Nobody', values: people }, input.id);

    await fillIn(input, '@zz');
    const menu = document.querySelector('.tribute-container') as HTMLElement;
    expect(tribute.isActive).to.be.true;
    expect(menu.textContent).to.equal('Nobody');

    await press('Enter');

    expect(input.innerHTML).to.equal('@zz<div><br></div>');
    expect(tribute.isActive).to.be.false;
    expect(menu.style.display).to.equal('none');

    detachTribute(tribute, input.id);
  });
});

for (const elementType of ['text', 'contenteditable']) {
  describe(`Tribute text typed after a trigger. For : ${elementType}`, () => {
    afterEach(() => {
      clearDom();
    });

    const start = (minimum: number) => {
      const input = createDomElement(elementType);
      const selectTemplate = (item) => item.original.value;
      return { input, tribute: attachTribute({ menuShowMinLength: minimum, selectTemplate, values: people }, input.id) };
    };
    const offered = () => [...document.querySelectorAll('.tribute-container li')].map((item) => item.textContent);

    it('opens the menu for every mention when a minimum length is set', async () => {
      const { input, tribute } = start(1);

      await fillIn(input, '@Jor');
      expect(tribute.isActive).to.be.true;
      await press('Enter');
      expect(tribute.isActive).to.be.false;

      await press('@');
      expect(tribute.isActive).to.be.false;
      await press('W');
      expect(tribute.isActive).to.be.true;
      expect(offered()).to.deep.equal(['Sir Walter Riley']);

      detachTribute(tribute, input.id);
    });

    it('waits for a longer minimum, and again after deleting below it', async () => {
      const { input, tribute } = start(2);

      await fillIn(input, '@J');
      expect(tribute.isActive).to.be.false;
      await press('o');
      expect(tribute.isActive).to.be.true;

      await press('Backspace');
      expect(tribute.isActive).to.be.false;
      await press('Backspace');
      await press('W');
      await press('a');
      expect(tribute.isActive).to.be.true;
      expect(offered()).to.deep.equal(['Sir Walter Riley']);

      detachTribute(tribute, input.id);
    });

    for (const minimum of [0, 1]) {
      it(`opens the menu when the next letter is typed before the trigger's key comes up. Minimum : ${minimum}`, async () => {
        const { input, tribute } = start(minimum);

        input.focus();
        await userEvent.keyboard('{@>}J{/@}');
        expect(tribute.isActive).to.be.true;
        expect(offered()).to.deep.equal(['Jordan Humphreys']);

        detachTribute(tribute, input.id);
      });

      it(`stays closed when typing goes on after Escape. Minimum : ${minimum}`, async () => {
        const { input, tribute } = start(minimum);

        await fillIn(input, '@Jo');
        expect(tribute.isActive).to.be.true;
        await press('Escape');
        await press('r');
        expect(tribute.isActive).to.be.false;

        detachTribute(tribute, input.id);
      });
    }

    it('leaves an address closed', async () => {
      const { input, tribute } = start(0);

      input.focus();
      await userEvent.keyboard('jo{@>}J{/@}');
      expect(tribute.isActive).to.be.false;

      detachTribute(tribute, input.id);
    });

    it('goes on after a trigger that was put in from outside', async () => {
      const { input, tribute } = start(0);

      tribute.showMenuForCollection(input);
      expect(tribute.isActive).to.be.true;
      await press('W');
      expect(tribute.isActive).to.be.true;
      expect(offered()).to.deep.equal(['Sir Walter Riley']);

      detachTribute(tribute, input.id);
    });
  });
}

describe('Tribute replacing text in a field', () => {
  afterEach(() => {
    clearDom();
  });

  const pick = async (collectionObject: object, before: string, after: string) => {
    const input = createDomElement();
    input.value = after;
    const selectTemplate = (item) => item.original.value;
    const tribute = attachTribute({ selectTemplate, values: people, ...collectionObject }, input.id);

    input.focus();
    input.setSelectionRange(0, 0);
    await userEvent.keyboard(before);
    await press('Enter');
    detachTribute(tribute, input.id);
    clearDom();
    return input.value;
  };

  it('keeps what stands after the caret, whatever the suffix', async () => {
    expect(await pick({ replaceTextSuffix: ', ' }, '@Jor', ' hello')).to.equal('Jordan Humphreys,  hello');
    expect(await pick({ replaceTextSuffix: '' }, '@Jor', ' hello')).to.equal('Jordan Humphreys hello');
    expect(await pick({}, '@Jor', ' hello')).to.equal('Jordan Humphreys  hello');
    expect(await pick({ autocompleteMode: true }, 'Jor', '.')).to.equal('Jordan Humphreys .');
  });
});
