// The part of YAML the navigation file (navigation.yaml) is written in, read without a dependency:
//
//   key: value            a mapping; a value is a scalar, a flow list or map, or a block below
//   key:                  its value is the block indented below it (or a list at the same indent)
//   - item                a list; "- key: value" starts a mapping item whose other keys line up
//   [a, "b c", 3]         a flow list
//   { id: x, order: [a] } a flow mapping, flow values nested
//   "text", 'text'        quoted strings; plain words otherwise; true, false, null, numbers
//   # comment             to the end of the line, outside quotes
//
// Anchors, tags, multi-line strings and documents are not read: the file needs none, and one that
// uses them gets an error naming its line. Every error is a YamlError with the line (1-based).

export class YamlError extends Error {
  readonly line: number;
  constructor(message: string, line: number) {
    super(`line ${line}: ${message}`);
    this.line = line;
  }
}

interface Line { indent: number; text: string; line: number; }

export class YamlSubset {
  static parse(text: string): unknown {
    const lines = YamlSubset.lines(text);
    if (!lines.length) return null;
    const [value, next] = YamlSubset.block(lines, 0, lines[0].indent);
    if (next < lines.length) throw new YamlError("this line is not inside what is above it: check its indentation", lines[next].line);
    return value;
  }

  // Non-blank lines, comments removed, with their indentation. Tabs are not indentation in YAML.
  private static lines(text: string): Line[] {
    const out: Line[] = [];
    text.replace(/\r\n?/g, "\n").split("\n").forEach((raw, index) => {
      const line = index + 1;
      if (/^\t/.test(raw)) throw new YamlError("indent with spaces, not tabs", line);
      const stripped = YamlSubset.stripComment(raw).replace(/\s+$/, "");
      if (!stripped.trim()) return;
      if (/^(---|\.\.\.)$/.test(stripped.trim())) throw new YamlError("one document only: remove the --- line", line);
      out.push({ indent: stripped.length - stripped.trimStart().length, text: stripped.trim(), line });
    });
    return out;
  }

  private static stripComment(raw: string): string {
    let quote: string | null = null;
    for (let i = 0; i < raw.length; i++) {
      const c = raw[i];
      if (quote) { if (c === quote) quote = null; continue; }
      if (c === '"' || c === "'") quote = c;
      else if (c === "#" && (i === 0 || /\s/.test(raw[i - 1]))) return raw.slice(0, i);
    }
    return raw;
  }

  // A block at `indent`: a list when its first line starts with "-", else a mapping.
  private static block(lines: Line[], at: number, indent: number): [unknown, number] {
    return YamlSubset.isItem(lines[at].text) ? YamlSubset.list(lines, at, indent) : YamlSubset.mapping(lines, at, indent);
  }

  private static isItem(text: string): boolean { return text === "-" || text.startsWith("- "); }

  private static list(lines: Line[], at: number, indent: number): [unknown[], number] {
    const out: unknown[] = [];
    let i = at;
    while (i < lines.length && lines[i].indent === indent && YamlSubset.isItem(lines[i].text)) {
      const { line } = lines[i];
      const rest = lines[i].text.slice(1).trimStart();
      if (!rest) {
        // "-" alone: the item is the block below.
        if (i + 1 >= lines.length || lines[i + 1].indent <= indent) { out.push(null); i++; continue; }
        const [value, next] = YamlSubset.block(lines, i + 1, lines[i + 1].indent);
        out.push(value); i = next; continue;
      }
      if (YamlSubset.keyOf(rest, line)) {
        // "- key: value": a mapping whose keys line up with "key".
        const inner = indent + (lines[i].text.length - rest.length);
        const copy = lines.slice();
        copy[i] = { indent: inner, text: rest, line };
        const [value, next] = YamlSubset.mapping(copy, i, inner);
        out.push(value); i = next; continue;
      }
      out.push(YamlSubset.inline(rest, line)); i++;
      if (i < lines.length && lines[i].indent > indent) throw new YamlError("unexpected indentation after a list item", lines[i].line);
    }
    return [out, i];
  }

  private static mapping(lines: Line[], at: number, indent: number): [Record<string, unknown>, number] {
    const out: Record<string, unknown> = {};
    let i = at;
    while (i < lines.length && lines[i].indent === indent) {
      const { text, line } = lines[i];
      if (YamlSubset.isItem(text)) throw new YamlError("a list item where a key was expected", line);
      const key = YamlSubset.keyOf(text, line);
      if (!key) throw new YamlError(`expected "key: value", found "${text}"`, line);
      if (Object.hasOwn(out, key.key)) throw new YamlError(`the key "${key.key}" is given twice`, line);
      i++;
      if (key.rest) { out[key.key] = YamlSubset.inline(key.rest, line); }
      else if (i < lines.length && (lines[i].indent > indent || (lines[i].indent === indent && YamlSubset.isItem(lines[i].text)))) {
        const [value, next] = YamlSubset.block(lines, i, lines[i].indent);
        out[key.key] = value; i = next;
      } else out[key.key] = null;
      if (i < lines.length && lines[i].indent > indent) throw new YamlError("unexpected indentation", lines[i].line);
    }
    return [out, i];
  }

  // "key: rest" or "key:" (the key may be quoted); null when the text is no key.
  private static keyOf(text: string, line: number): { key: string; rest: string } | null {
    let key: string, after: string;
    if (text[0] === '"' || text[0] === "'") {
      const end = text.indexOf(text[0], 1);
      if (end < 0) throw new YamlError("a quote is not closed", line);
      key = text.slice(1, end); after = text.slice(end + 1);
      if (!after.startsWith(":")) return null;
    } else {
      if (text[0] === "[" || text[0] === "{") return null;
      const m = text.match(/^([^:\s][^:]*?):(\s|$)/);
      if (!m) return null;
      key = m[1].trim(); after = text.slice(m[1].length);
    }
    return { key, rest: after.slice(1).trim() };
  }

  // A value on one line: a flow list or mapping, or a scalar.
  private static inline(text: string, line: number): unknown {
    const reader = new FlowReader(text, line);
    const value = reader.value();
    reader.end();
    return value;
  }

  static scalar(word: string): unknown {
    if (word === "true") return true;
    if (word === "false") return false;
    if (word === "null" || word === "~") return null;
    if (/^-?\d+(\.\d+)?$/.test(word)) return Number(word);
    return word;
  }
}

// Reads one line's flow value: [ … ], { … }, a quoted string, or a plain scalar.
class FlowReader {
  private at = 0;
  private readonly text: string;
  private readonly line: number;
  constructor(text: string, line: number) { this.text = text; this.line = line; }

  value(): unknown {
    this.space();
    const c = this.text[this.at];
    if (c === "[") return this.list();
    if (c === "{") return this.map();
    if (c === '"' || c === "'") return this.quoted();
    return this.plain(false);
  }

  end(): void {
    this.space();
    if (this.at < this.text.length) throw new YamlError(`unexpected "${this.text.slice(this.at)}"`, this.line);
  }

  private list(): unknown[] {
    this.at++;
    const out: unknown[] = [];
    this.space();
    if (this.text[this.at] === "]") { this.at++; return out; }
    for (;;) {
      out.push(this.value());
      this.space();
      const c = this.text[this.at++];
      if (c === "]") return out;
      if (c !== ",") throw new YamlError("expected , or ] in a list", this.line);
    }
  }

  private map(): Record<string, unknown> {
    this.at++;
    const out: Record<string, unknown> = {};
    this.space();
    if (this.text[this.at] === "}") { this.at++; return out; }
    for (;;) {
      this.space();
      const key = this.text[this.at] === '"' || this.text[this.at] === "'" ? String(this.quoted()) : String(this.plain(true));
      this.space();
      if (this.text[this.at++] !== ":") throw new YamlError(`expected : after "${key}"`, this.line);
      if (Object.hasOwn(out, key)) throw new YamlError(`the key "${key}" is given twice`, this.line);
      out[key] = this.value();
      this.space();
      const c = this.text[this.at++];
      if (c === "}") return out;
      if (c !== ",") throw new YamlError("expected , or } in a mapping", this.line);
    }
  }

  private quoted(): string {
    const quote = this.text[this.at++];
    let out = "";
    while (this.at < this.text.length) {
      const c = this.text[this.at++];
      if (c === quote) {
        if (quote === "'" && this.text[this.at] === "'") { out += "'"; this.at++; continue; }
        return out;
      }
      if (c === "\\" && quote === '"') { const n = this.text[this.at++]; out += n === "n" ? "\n" : n === "t" ? "\t" : n; continue; }
      out += c;
    }
    throw new YamlError("a quote is not closed", this.line);
  }

  // A plain word: inside a flow it stops at , ] } (and : for a key); outside, it is the rest.
  private plain(isKey: boolean): unknown {
    const start = this.at;
    while (this.at < this.text.length) {
      const c = this.text[this.at];
      if (this.inFlow() && (c === "," || c === "]" || c === "}")) break;
      if (isKey && c === ":") break;
      this.at++;
    }
    const word = this.text.slice(start, this.at).trim();
    if (!word) throw new YamlError("a value is missing", this.line);
    return isKey ? word : YamlSubset.scalar(word);
  }

  // Whether the reader is inside [ ] or { } (a plain value outside them runs to the end).
  private inFlow(): boolean {
    let depth = 0, quote: string | null = null;
    for (let i = 0; i < this.at; i++) {
      const c = this.text[i];
      if (quote) { if (c === quote) quote = null; continue; }
      if (c === '"' || c === "'") quote = c;
      else if (c === "[" || c === "{") depth++;
      else if (c === "]" || c === "}") depth--;
    }
    return depth > 0;
  }

  private space(): void { while (this.text[this.at] === " ") this.at++; }
}
