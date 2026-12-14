/**
 * Runs inside the browser page (serialized by Playwright's addInitScript),
 * so it must be fully self-contained.
 *
 * Privacy: input/textarea/select `.value` is never read. Text inside
 * contenteditable regions is never read. Password and email fields are
 * reported as "[masked]".
 */
export function installClickRecorder(): void {
  if (window !== window.top) return;
  const w = window as unknown as Record<string, unknown>;
  if (w.__pmInstalled) return;
  w.__pmInstalled = true;

  const MASK = '[masked]';
  const TARGETS = 'a[href],button,input,select,textarea,summary,label,[role],[data-testid]';

  const clean = (s: string | null | undefined): string =>
    (s ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);

  const isField = (el: Element): boolean =>
    el instanceof HTMLInputElement ||
    el instanceof HTMLTextAreaElement ||
    el instanceof HTMLSelectElement ||
    (el instanceof HTMLElement && el.isContentEditable);

  const isSensitive = (el: Element): boolean => {
    if (!(el instanceof HTMLInputElement)) return false;
    const type = el.type.toLowerCase();
    const ac = (el.getAttribute('autocomplete') ?? '').toLowerCase();
    return type === 'password' || type === 'email' || ac.includes('password') || ac.includes('email');
  };

  const roleOf = (el: Element): string => {
    const explicit = el.getAttribute('role');
    if (explicit) return explicit.split(' ')[0];
    const tag = el.tagName.toLowerCase();
    if (tag === 'a') return el.hasAttribute('href') ? 'link' : 'generic';
    if (tag === 'button' || tag === 'summary') return 'button';
    if (tag === 'select') return 'combobox';
    if (tag === 'textarea') return 'textbox';
    if (/^h[1-6]$/.test(tag)) return 'heading';
    if (tag === 'img') return 'img';
    if (tag === 'input') {
      const t = (el as HTMLInputElement).type.toLowerCase();
      if (t === 'checkbox' || t === 'radio') return t;
      if (t === 'button' || t === 'submit' || t === 'reset' || t === 'image') return 'button';
      if (t === 'range') return 'slider';
      return 'textbox';
    }
    if (el instanceof HTMLElement && el.isContentEditable) return 'textbox';
    return 'generic';
  };

  const nameOf = (el: Element): string => {
    const aria = el.getAttribute('aria-label');
    if (aria) return clean(aria);
    const labelledBy = el.getAttribute('aria-labelledby');
    if (labelledBy) {
      const text = labelledBy
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent ?? '')
        .join(' ');
      if (clean(text)) return clean(text);
    }
    if (isField(el)) {
      // Labels and placeholders only - never the field's value or content.
      const labels = (el as HTMLInputElement).labels;
      if (labels && labels.length) return clean(labels[0].textContent);
      if (el instanceof HTMLInputElement && ['button', 'submit', 'reset'].includes(el.type)) {
        return clean(el.getAttribute('value'));
      }
      return clean(el.getAttribute('placeholder') ?? el.getAttribute('title'));
    }
    if (el instanceof HTMLImageElement) return clean(el.alt);
    if (el instanceof HTMLElement && el.closest('[contenteditable]:not([contenteditable="false"])')) {
      return clean(el.getAttribute('title'));
    }
    return clean((el as HTMLElement).innerText ?? el.textContent) || clean(el.getAttribute('title'));
  };

  const cssPath = (el: Element): string => {
    const parts: string[] = [];
    let node: Element | null = el;
    while (node && node !== document.documentElement) {
      if (node.id) {
        parts.unshift(`#${CSS.escape(node.id)}`);
        break;
      }
      let part = node.tagName.toLowerCase();
      const parent: Element | null = node.parentElement;
      if (parent) {
        const same = [...parent.children].filter((c) => c.tagName === node!.tagName);
        if (same.length > 1) part += `:nth-of-type(${same.indexOf(node) + 1})`;
      }
      parts.unshift(part);
      node = parent;
    }
    return parts.join(' > ');
  };

  const quote = (s: string): string => JSON.stringify(s);

  const describe = (el: Element) => {
    const role = roleOf(el);
    const sensitive = isSensitive(el);
    const name = sensitive ? '' : nameOf(el);
    const testId = el.getAttribute('data-testid');
    let locator: string;
    if (testId) locator = `[data-testid=${quote(testId)}]`;
    else if (name && role !== 'generic') locator = `getByRole(${quote(role)}, { name: ${quote(name)} })`;
    else if (el.id) locator = `#${CSS.escape(el.id)}`;
    else if (el.getAttribute('name')) locator = `${el.tagName.toLowerCase()}[name=${quote(el.getAttribute('name')!)}]`;
    else locator = cssPath(el);
    return { role, text: sensitive ? MASK : name, locator };
  };

  document.addEventListener(
    'click',
    (e) => {
      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;
      const el = target.closest(TARGETS) ?? target;
      const record = w.__pmRecordClick as ((info: unknown) => void) | undefined;
      record?.({ pageUrl: location.href, ...describe(el) });
    },
    true,
  );
}
