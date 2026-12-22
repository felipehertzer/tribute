// Thanks to https://github.com/mattyork/fuzzy
import type { ITribute, ITributeSearch, TributeItem, TributeSearchOpts } from './type';

/** The letters still to match, from one of them on: where it is, the score they add and the ones after it. */
type Tail = { index: number; score: number; next?: Tail };

/**
 * Finds the letters of `word` in `text`, in order. A letter scores one, plus one for each matched letter right before it,
 * and the best total wins; of equal ones, the earliest.
 *
 * The best way to place the letters left depends only on where the last one was and how many adjacent ones it ended, so
 * each of those cases is worked out once: trying every placement takes seconds on a name that repeats its letters.
 */
function bestMatch(text: string, word: string): { score: number; indices: number[] } | undefined {
  const known = new Map<string, Tail | undefined>();

  const find = (from: number, letter: number, run: number): Tail | undefined => {
    const key = `${from} ${letter} ${run}`;
    if (known.has(key)) return known.get(key);

    let best: Tail | undefined;
    for (let index = text.indexOf(word.charAt(letter), from); index > -1; index = text.indexOf(word.charAt(letter), index + 1)) {
      const adjacent = index === from ? run + 1 : 1;
      const next = letter + 1 < word.length ? find(index + 1, letter + 1, adjacent) : undefined;
      // The letters after this one aren't there, so they aren't after a later one either.
      if (!next && letter + 1 < word.length) break;

      const score = adjacent + (next?.score ?? 0);
      if (!best || score > best.score) best = { index, score, next };
    }
    known.set(key, best);
    return best;
  };

  if (word === '') return { score: 0, indices: [] };
  const first = find(0, 0, 0);
  if (!first) return undefined;

  const indices: number[] = [];
  for (let tail: Tail | undefined = first; tail; tail = tail.next) indices.push(tail.index);
  return { score: first.score, indices };
}

class TributeSearch<T extends {}> implements ITributeSearch<T> {
  tribute: ITribute<T>;

  constructor(tribute: ITribute<T>) {
    this.tribute = tribute;
  }

  simpleFilter(pattern: string, array: string[]) {
    return array.filter((string) => {
      return this.test(pattern, string);
    });
  }

  test(pattern: string, string: string) {
    return this.match(pattern, string) !== null;
  }

  match(pattern: string, string: string, opts?: TributeSearchOpts<T>) {
    const _opts = opts || {};
    const pre = _opts.pre || '';
    const post = _opts.post || '';
    const compareString = (_opts.caseSensitive && string) || string.toLowerCase();

    if (_opts.skip) {
      return { rendered: string, score: 0 };
    }

    const _pattern = (_opts.caseSensitive && pattern) || pattern.toLowerCase();

    // Only the last word typed is looked for.
    const separator = this.tribute.autocompleteSeparator;
    const best = bestMatch(compareString, separator ? (_pattern.split(separator).pop() ?? '') : _pattern);
    if (!best) {
      return null;
    }
    return {
      rendered: this.render(string, best.indices, pre, post),
      score: best.score,
    };
  }

  render(string: string, indices: number[], pre: string, post: string) {
    let rendered = string.substring(0, indices[0]);

    indices.forEach((index, i) => {
      rendered += pre + string[index] + post + string.substring(index + 1, indices[i + 1] ? indices[i + 1] : string.length);
    });

    return rendered;
  }

  filter(pattern: string, arr: T[], opts?: TributeSearchOpts<T>) {
    const _opts = opts || {};
    return arr
      .reduce((prev: TributeItem<T>[], element: T, idx: number, _arr) => {
        let str: string | T | null | undefined = element;

        if (_opts.extract) {
          str = _opts.extract(element);

          if (!str) {
            // take care of undefineds / nulls / etc.
            str = '';
          }
        }

        const rendered = typeof str === 'string' ? this.match(pattern, str, _opts) : null;

        if (rendered != null) {
          prev[prev.length] = {
            string: rendered.rendered,
            score: rendered.score,
            index: idx,
            original: element,
          };
        }

        return prev;
      }, [])

      .sort((a: TributeItem<T>, b: TributeItem<T>) => {
        const compare = b.score - a.score;
        if (compare) return compare;
        return a.index - b.index;
      });
  }
}

export default TributeSearch;
