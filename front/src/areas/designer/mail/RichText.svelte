<script lang="ts" module>
  import { SvelteMap } from 'svelte/reactivity';

  import { type FieldId, limits } from './model.ts';
  import type { Selected } from './richdom.ts';

  export type TextControl = {
    readonly allows: { bold: boolean; italic: boolean; list: boolean; link: boolean; field: boolean };
    readonly marks: { bold: boolean; italic: boolean; link: string | null; list: boolean };
    toggle(mark: 'bold' | 'italic'): void;
    toggleList(): void;
    linkRange(): Selected & { url: string | null };
    setLink(range: Selected, url: string | null): void;
    insertField(field: FieldId, fallback: string): void;
    fieldAt(chip: Element): number | undefined;
    changeField(place: number, fallback: string | undefined): void;
    focus(): void;
  };

  export const texts = new SvelteMap<string, TextControl>();
</script>

<script lang="ts">
  import { placeOf, read, readPasted, readPastedText, render, select, selectionIn, shows } from './richdom.ts';
  import { type Marks, type Rich, changeField, isEmpty, lengthOf, linkAround, marksIn, replace, replaceWithBlocks, setLink, split, toggleList, toggleMark, withMarks } from './richtext.ts';

  let {
    value,
    kind = 'plain',
    editable = false,
    placeholder = '',
    label = '',
    name,
    onchange,
    onundo,
    onredo,
  }: {
    value: Rich;
    kind?: 'plain' | 'line' | 'blocks';
    editable?: boolean;
    placeholder?: string;
    label?: string;
    name?: string | undefined;
    onchange?: ((value: Rich) => void) | undefined;
    onundo?: (() => void) | undefined;
    onredo?: (() => void) | undefined;
  } = $props();

  let root = $state<HTMLElement>();

  let shown: Rich | undefined;

  const plain = $derived(kind === 'plain');

  const flow = $derived(kind === 'blocks' ? 'blocks' : 'line');

  const same = (one: Rich | undefined, other: Rich | undefined) => JSON.stringify(one) === JSON.stringify(other);

  let composing = false;

  let held: Selected | undefined;

  const marks = $state<TextControl['marks']>({ bold: false, italic: false, link: null, list: false });

  let pending: { at: number; marks: Partial<Marks> } | undefined;

  const allows = $derived({ bold: !plain && flow === 'blocks', italic: !plain, list: !plain && flow === 'blocks', link: !plain && flow === 'blocks', field: !plain });

  function show(element: HTMLElement) {
    const stored = value;

    if (same(stored, shown)) return;

    const caret = document.activeElement === element ? selectionIn(element, flow) : undefined;

    render(element, stored, flow);
    shown = stored;

    if (caret) select(element, caret, flow);
  }

  function emit(rich: Rich) {
    if (same(rich, shown)) return;

    shown = rich;
    onchange?.(rich);
  }

  const fit = (rich: Rich) => (plain && lengthOf(rich) > limits.Line.max ? replace(rich, limits.Line.max, lengthOf(rich), []) : rich);

  const now = (element: HTMLElement) => fit(read(element, flow));

  const range = (element: HTMLElement): Selected => selectionIn(element, flow) ?? held ?? { start: lengthOf(now(element)), end: lengthOf(now(element)) };

  function apply(element: HTMLElement, rich: Rich, caret: Selected, focus = true) {
    render(element, rich, flow);

    if (focus) {
      element.focus();
      select(element, caret, flow);
    }

    held = caret;
    emit(rich);
    noteMarks(element);
  }

  function noteMarks(element: HTMLElement) {
    const selected = selectionIn(element, flow);

    if (!selected) return;

    held = selected;

    if (pending && (selected.start !== pending.at || selected.end !== pending.at)) pending = undefined;

    const rich = now(element);
    const at = marksIn(rich, selected.start, selected.end);

    Object.assign(marks, { bold: at.bold, italic: at.italic, link: linkAround(rich, selected.start)?.url ?? null, list: listAt(rich, selected.start), ...pending?.marks });
  }

  function listAt(rich: Rich, place: number): boolean {
    let passed = 0;

    for (const block of rich) {
      passed += block.inline.reduce((sum, one) => sum + (one.t === 'text' ? one.text.length : 1), 0);

      if (place <= passed) return block.list;

      passed += 1;
    }

    return false;
  }

  const control: TextControl = {
    get allows() {
      return allows;
    },
    marks,
    toggle(mark) {
      if (!root || !allows[mark]) return;

      const at = range(root);

      if (at.start !== at.end) return apply(root, toggleMark(now(root), at.start, at.end, mark), at);

      pending = { at: at.start, marks: { ...pending?.marks, [mark]: !marks[mark] } };
      marks[mark] = !marks[mark];
    },
    toggleList() {
      if (!root || !allows.list) return;

      const at = range(root);

      apply(root, toggleList(now(root), at.start, at.end), at);
    },
    linkRange() {
      if (!root) return { start: 0, end: 0, url: null };

      const at = range(root);
      const around = at.start === at.end ? linkAround(now(root), at.start) : undefined;

      return around ?? { ...at, url: marksIn(now(root), at.start, at.end).link };
    },
    setLink(at, url) {
      if (!root || !allows.link) return;

      if (at.start === at.end && url !== null) {
        const words = url.replace(/^(https?:\/\/|mailto:)/, '');

        apply(root, replace(now(root), at.start, at.end, [{ t: 'text', text: words, marks: { bold: false, italic: false, link: url } }]), { start: at.start + words.length, end: at.start + words.length });
      } else {
        apply(root, setLink(now(root), at.start, at.end, url), at);
      }
    },
    insertField(field, fallback) {
      if (!root || !allows.field) return;

      const at = range(root);
      const before = marksIn(now(root), at.start, at.start);

      apply(root, replace(now(root), at.start, at.end, [{ t: 'field', field, fallback, marks: { ...before, link: null } }]), { start: at.start + 1, end: at.start + 1 });
    },
    fieldAt: (chip) => (root && chip.parentNode ? placeOf(root, chip.parentNode, Array.prototype.indexOf.call(chip.parentNode.childNodes, chip), flow) : undefined),
    changeField(place, fallback) {
      const after = place + (fallback === undefined ? 0 : 1);

      if (root) apply(root, changeField(now(root), place, fallback), { start: after, end: after }, false);
    },
    focus() {
      if (!root) return;

      const at = range(root);

      root.focus();
      select(root, at, flow);
    },
  };

  function register() {
    if (name === undefined) return;

    const key = name;

    texts.set(key, control);

    return () => {
      if (texts.get(key) === control) texts.delete(key);
    };
  }

  function input(event: Event & { currentTarget: HTMLElement }) {
    if (composing) return;

    const element = event.currentTarget;
    const caret = selectionIn(element, flow);
    const chosen = caret && pending && caret.start === caret.end && caret.start > pending.at ? pending : undefined;
    const rich = chosen && caret ? withMarks(now(element), chosen.at, caret.start, chosen.marks) : now(element);

    pending = undefined;

    if (!shows(element, rich, flow)) {
      render(element, rich, flow);

      if (caret) select(element, caret, flow);
    }

    element.toggleAttribute('data-empty', isEmpty(rich));
    emit(rich);
  }

  function beforeinput(event: InputEvent & { currentTarget: HTMLElement }) {
    const element = event.currentTarget;
    const at = range(element);

    switch (event.inputType) {
      case 'historyUndo':
        event.preventDefault();
        onundo?.();
        break;
      case 'historyRedo':
        event.preventDefault();
        onredo?.();
        break;
      case 'insertParagraph':
        event.preventDefault();

        if (flow === 'blocks' && !plain) {
          const cut = split(now(element), at.start, at.end);

          apply(element, cut.rich, { start: cut.caret, end: cut.caret });
        } else {
          element.blur();
        }

        break;
      case 'insertLineBreak':
        event.preventDefault();

        if (flow === 'blocks' && !plain) apply(element, replace(now(element), at.start, at.end, [{ t: 'break' }]), { start: at.start + 1, end: at.start + 1 });

        break;
      case 'formatBold':
      case 'formatItalic':
        event.preventDefault();
        control.toggle(event.inputType === 'formatBold' ? 'bold' : 'italic');
        break;
      default:
        if (event.inputType.startsWith('format')) event.preventDefault();
    }
  }

  function paste(event: ClipboardEvent & { currentTarget: HTMLElement }) {
    event.preventDefault();

    const element = event.currentTarget;
    const data = event.clipboardData;

    if (!data) return;

    const html = plain ? '' : data.getData('text/html');
    const pasted = html === '' ? readPastedText(plain ? data.getData('text/plain').replace(/\s+/g, ' ') : data.getData('text/plain'), flow) : readPasted(html, flow);
    const at = range(element);
    const rich = fit(replaceWithBlocks(now(element), at.start, at.end, pasted));
    const caret = Math.min(at.start + lengthOf(pasted), lengthOf(rich));

    apply(element, rich, { start: caret, end: caret });
  }

  function noteSelection(element: HTMLElement) {
    const changed = () => {
      if (document.activeElement === element) noteMarks(element);
    };

    document.addEventListener('selectionchange', changed);

    return () => document.removeEventListener('selectionchange', changed);
  }
</script>

{#if editable}
  <div
    bind:this={root}
    class={['rich', { blocks: flow === 'blocks' }]}
    contenteditable="true"
    role="textbox"
    tabindex="0"
    aria-multiline={flow === 'blocks'}
    aria-label={label}
    spellcheck="true"
    data-placeholder={placeholder}
    data-text={name}
    oninput={input}
    onbeforeinput={beforeinput}
    onpaste={paste}
    ondrop={(event) => event.preventDefault() /* Else the browser takes away the words that somebody drags, and they come nowhere. */}
    oncompositionstart={() => (composing = true)}
    oncompositionend={(event) => {
      composing = false;
      input(event);
    }}
    {@attach show}
    {@attach register}
    {@attach noteSelection}
  ></div>
{:else}
  <div bind:this={root} class={['rich', { blocks: flow === 'blocks' }]} {@attach show}></div>
{/if}
