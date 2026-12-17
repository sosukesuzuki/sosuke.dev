import type { Kind, Token } from "./theme.ts";

/**
 * Highlights JavaScript, TypeScript and JSX. It works in two steps: `lex()`
 * splits the source into lexemes, then each identifier is colored by the
 * lexemes around it. It does not parse, so that it copes with snippets that
 * are incomplete or use syntax that is still being proposed.
 */
export function tokenizeScript(code: string): Token[] {
  const lexemes = lex(code);
  classify(lexemes.filter((lexeme) => lexeme.type !== "trivia"));
  return lexemes;
}

type Type = "trivia" | "word" | "punctuation" | "literal";

interface Lexeme extends Token {
  type: Type;
}

const KEYWORDS = new Set(
  "as async await break case catch class const continue debugger default delete do else enum export extends finally for from function get if implements import in instanceof interface is keyof let namespace new of return satisfies set static switch throw try type typeof using var void while with yield abstract accessor assert declare infer module override private protected public readonly constructor".split(
    " ",
  ),
);

/** Keywords that are identifiers unless the next lexeme says otherwise. */
const CONTEXTUAL: Record<string, RegExp> = {
  abstract: /^class$/,
  accessor: /^[\w$#[]/,
  as: /^[\w$"'{[(]/,
  assert: /^\{$/,
  async: /^[\w$(*]/,
  constructor: /^[(<]$/,
  declare: /^[\w$]/,
  from: /^["'`\w$]/,
  get: /^[\w$#["']/,
  infer: /^[\w$]/,
  is: /^[\w$]/,
  module: /^[\w$"']/,
  namespace: /^[\w$]/,
  of: /^[\w$[("'`]/,
  override: /^[\w$#[]/,
  private: /^[\w$#[]/,
  protected: /^[\w$#[]/,
  public: /^[\w$#[]/,
  readonly: /^[\w$#["']/,
  satisfies: /^[\w$"'{[(]/,
  set: /^[\w$#["']/,
  static: /^[\w$#[{*]/,
  type: /^(?!from$)[\w${]/,
  using: /^[\w$]/,
  with: /^[({]$/,
};

const CONSTANTS = /^(?:true|false|null|undefined|NaN|Infinity|this|super)$/;
const PRIMITIVES =
  /^(?:any|bigint|boolean|never|null|number|object|string|symbol|undefined|unknown|void|true|false|this)$/;
const TYPE_OPERATORS =
  /^(?:as|asserts|extends|in|infer|is|keyof|new|readonly|typeof|unique)$/;

/** Keywords after which an expression begins, so `/` starts a regex. */
const BEFORE_EXPRESSION =
  /^(?:await|case|default|delete|do|else|extends|in|instanceof|new|of|return|throw|typeof|void|yield)$/;

const LEXEME = new RegExp(
  [
    String.raw`(?<space>\s+)`,
    String.raw`(?<comment>\/\/.*|\/\*[^]*?(?:\*\/|$)|^#!.*)`,
    String.raw`(?<string>"(?:\\[^]|[^"\\\n])*"?|'(?:\\[^]|[^'\\\n])*'?)`,
    String.raw`(?<number>(?:0[xob][\da-f_]+|(?:\d[\d_]*(?:\.[\d_]*)?|\.\d[\d_]*)(?:e[+-]?\d+)?)n?)`,
    String.raw`(?<word>#?[\p{ID_Start}$_][\p{ID_Continue}$\u200c\u200d]*)`,
    String.raw`(?<punctuation>=>|\.{3}|\?\.(?!\d)|(?:&&|\|\||\?\?|\*\*|<<|>>>?)=|[=!]==?|[-+*/%&|^<]=|&&|\|\||\?\?|\*\*|\+\+|--|[^])`,
  ].join("|"),
  "iuy",
);
const REGEX =
  /(?<body>\/(?![*/])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\[\n])+\/)(?<flags>[a-z]*)/y;

function lex(code: string): Lexeme[] {
  const lexemes: Lexeme[] = [];
  let position = 0;
  /** The last lexeme that is neither a space nor a comment. */
  let previous: Lexeme | undefined;

  const push = (text: string, type: Type, kind?: Kind) => {
    if (!text) return;
    const lexeme: Lexeme = { text, type, kind };
    lexemes.push(lexeme);
    if (type !== "trivia") previous = lexeme;
    position += text.length;
  };

  /** Pushes a string, with its escape sequences in another color. */
  const pushString = (text: string) => {
    for (const part of text.split(/(\\(?:u\{[^}]*\}|u.{4}|x..|[^]))/)) {
      push(part, "literal", part.startsWith("\\") ? "constant" : "string");
    }
  };

  const expectsExpression = () => {
    if (!previous) return true;
    if (previous.type === "word") return BEFORE_EXPRESSION.test(previous.text);
    return previous.type === "punctuation" && !/^[)\]}]$/.test(previous.text);
  };

  /** Reads until the `}` that closes the current block, or to the end. */
  const readCode = (nested: boolean) => {
    let depth = 0;
    while (position < code.length) {
      const char = code[position]!;
      if (nested && char === "}" && depth === 0) return;
      if (char === "{") depth++;
      if (char === "}") depth--;

      if (char === "`") {
        readTemplate();
        continue;
      }
      if (char === "/" && expectsExpression()) {
        REGEX.lastIndex = position;
        const groups = REGEX.exec(code)?.groups;
        if (groups) {
          push(groups.body!, "literal", "string");
          push(groups.flags!, "literal", "keyword");
          continue;
        }
      }
      if (
        char === "<" &&
        expectsExpression() &&
        // Not the type parameters of an arrow function
        /^<(?:>|[\p{ID_Start}$_][\w$.:-]*(?:\s+(?!extends\b)[\w{/]|\/?>))/u.test(
          code.slice(position),
        ) &&
        /<\/|\/>/.test(code.slice(position))
      ) {
        readJsx();
        continue;
      }

      LEXEME.lastIndex = position;
      const { groups } = LEXEME.exec(code)!;
      if (groups!.space) push(groups!.space, "trivia");
      else if (groups!.comment) push(groups!.comment, "trivia", "comment");
      else if (groups!.string) pushString(groups!.string);
      else if (groups!.number) push(groups!.number, "literal", "constant");
      else if (groups!.word) push(groups!.word, "word");
      else push(groups!.punctuation!, "punctuation");
    }
  };

  const readTemplate = () => {
    push("`", "literal", "string");
    while (position < code.length) {
      const [text] = /^(?:\\[^]|(?!\$\{)[^`\\])*/.exec(code.slice(position))!;
      pushString(text);
      if (code[position] !== "$") break;
      push("${", "literal", "string");
      // The expression starts afresh, e.g. `${/regex/}`
      previous = undefined;
      readCode(true);
      push(code.slice(position, position + 1), "literal", "string");
    }
    push(code.slice(position, position + 1), "literal", "string");
  };

  const readJsx = () => {
    let depth = 0;
    do {
      const rest = code.slice(position);
      const tag = /^(<\/?)([\w$.:-]*)/.exec(rest);
      if (tag) {
        const isClosing = tag[1] === "</";
        push(tag[1]!, "literal");
        const isComponent = /^[A-Z]|\./.test(tag[2]!);
        push(tag[2]!, "literal", isComponent ? "constant" : "tag");
        const isSelfClosing = readJsxAttributes();
        if (isClosing) depth--;
        else if (!isSelfClosing) depth++;
      } else if (rest.startsWith("{")) {
        readJsxExpression();
      } else {
        push(/^[^<{]+/.exec(rest)![0], "literal");
      }
    } while (depth > 0 && position < code.length);
  };

  /** Reads up to the end of the tag. Returns whether it is `/>`. */
  const readJsxAttributes = (): boolean => {
    while (position < code.length) {
      const rest = code.slice(position);
      const end = /^\/?>/.exec(rest);
      if (end) {
        push(end[0], "literal");
        return end[0] === "/>";
      }
      if (rest.startsWith("{")) {
        readJsxExpression();
        continue;
      }
      const [text] = /^(?:\s+|[\w$:-]+|"[^"]*"|'[^']*'|[^])/.exec(rest)!;
      if (/^["']./.test(text)) push(text, "literal", "string");
      else if (text === "=") push(text, "literal", "keyword");
      else push(text, "literal", /^[\w$]/.test(text) ? "function" : undefined);
    }
    return false;
  };

  const readJsxExpression = () => {
    push("{", "punctuation");
    readCode(true);
    push(code.slice(position, position + 1), "punctuation");
  };

  readCode(false);
  return lexemes;
}

type Brackets =
  | "params"
  | "class"
  | "interface"
  | "pattern"
  | "import"
  | "block"
  | "object"
  | "other";

/** Sets the kind of words and operators. `lexemes` has no spaces or comments. */
function classify(lexemes: Lexeme[]): void {
  const text = (i: number) =>
    lexemes[i]?.type === "literal" ? "" : (lexemes[i]?.text ?? "");
  const isWord = (i: number) => lexemes[i]?.type === "word";

  /** Index of each bracket to that of its counterpart. */
  const pairs = new Map<number, number>();
  const open: number[] = [];
  lexemes.forEach((lexeme, i) => {
    if (lexeme.type !== "punctuation") return;
    if (/^[([{]$/.test(lexeme.text)) open.push(i);
    if (/^[)\]}]$/.test(lexeme.text)) {
      const start = open.pop();
      if (start === undefined) return;
      pairs.set(start, i);
      pairs.set(i, start);
    }
  });

  /** Whether a function starts at `i`: `function`, `async`, `x =>`, `() =>` */
  const isFunctionAt = (i: number): boolean => {
    if (text(i) === "async") i++;
    if (text(i) === "function") return true;
    if (isWord(i)) return text(i + 1) === "=>";
    if (text(i) !== "(" || !pairs.has(i)) return false;
    const end = pairs.get(i)!;
    if (text(end + 1) === "=>") return true;
    // (a): T => b
    if (text(end + 1) !== ":") return false;
    const arrow = skipType(end + 2);
    return text(arrow) === "=>";
  };

  /** Skips a simple type and returns the index after it. */
  const skipType = (start: number): number => {
    let angles = 0;
    let i = start;
    for (; i < lexemes.length; i++) {
      const value = text(i);
      if (pairs.has(i)) {
        if (pairs.get(i)! < i) return i;
        // `{` after a complete type is the function body
        if (
          value === "{" &&
          i > start &&
          !/^(?:[|&<,]|=>)$/.test(text(i - 1))
        ) {
          return i;
        }
        i = pairs.get(i)!;
      } else if (
        isWord(i) &&
        i > start &&
        endsType(i - 1) &&
        !/^(?:extends|is|as|in)$/.test(value)
      ) {
        // The next statement, after an omitted semicolon
        return i;
      } else if (value === "<") angles++;
      else if (value === ">") angles--;
      else if (value === "=>" && text(i - 1) === ")") continue;
      else if (
        angles === 0 &&
        /^(?:=>|[,;]|[=!]?==?|[-+*/%]|&&|\|\||\?\?)$/.test(value)
      )
        return i;
    }
    return i;
  };

  /** Whether a type can end with the lexeme at `i`. */
  const endsType = (i: number) =>
    /^[)\]}>]$/.test(text(i)) ||
    lexemes[i]?.type === "literal" ||
    (isWord(i) && !TYPE_OPERATORS.test(text(i)));

  const context: Brackets[] = [];
  /** Brackets that were recognised before reaching them. */
  const known = new Map<number, Brackets>();
  /** Lexemes inside type annotations. */
  const types = new Set<number>();
  /** `?` of conditional expressions that wait for their `:`. */
  const conditionals: number[] = [];

  const markType = (start: number) => {
    const end = skipType(start);
    for (let i = start; i < end; i++) types.add(i);
  };

  const declareParams = (i: number) => {
    if (text(i) === "<") {
      const start = i;
      while (i < lexemes.length && text(i) !== "(") i++;
      for (let j = start; j < i; j++) types.add(j);
    }
    if (text(i) !== "(" || !pairs.has(i)) return;
    known.set(i, "params");
    const end = pairs.get(i)!;
    if (text(end + 1) === ":") {
      lexemes[end + 1]!.kind = "keyword";
      markType(end + 2);
    }
  };

  const contextOfBrace = (i: number): Brackets => {
    const before = text(i - 1);
    // `#{ x: 1 }`, or after an operator
    if (!before || before === "(" || before === "[") return "object";
    if (/^(?:=|[:,?#]|&&|\|\||\?\?|===?|!==?|return|\.{3})$/.test(before)) {
      return "object";
    }
    return "block";
  };

  lexemes.forEach((lexeme, i) => {
    if (lexeme.type === "literal") return;
    const value = lexeme.text;
    const before = text(i - 1);
    const after = text(i + 1);
    const current = context.at(-1);

    if (lexeme.type === "punctuation") {
      if (/^[([{]$/.test(value)) {
        let next = known.get(i);
        if (!next && value === "(" && isFunctionAt(i)) {
          declareParams(i);
          next = "params";
        }
        if (!next && value === "{") {
          // { a } and [a] inside parameters and declarations
          next = types.has(i)
            ? "interface"
            : current === "params" || current === "pattern"
              ? current
              : contextOfBrace(i);
        }
        if (!next && value === "[") {
          if (current === "params" || current === "pattern") next = current;
          // Index signatures
          if (current === "class" || current === "interface") next = "params";
        }
        context.push(next ?? "other");
        conditionals.push(0);
      } else if (/^[)\]}]$/.test(value)) {
        context.pop();
        conditionals.pop();
      } else if (value === "?" && after !== ":" && after !== ")") {
        lexeme.kind = "keyword";
        if (conditionals.length === 0) conditionals.push(0);
        conditionals[conditionals.length - 1]!++;
      } else if (value === ":") {
        if (lexeme.kind) return;
        if (conditionals.at(-1)) {
          conditionals[conditionals.length - 1]!--;
          lexeme.kind = "keyword";
        } else if (
          current === "params" ||
          current === "class" ||
          current === "interface"
        ) {
          lexeme.kind = "keyword";
          markType(i + 1);
        }
      } else if (/^[<>]$/.test(value)) {
        if (!types.has(i) && !isTypeArguments(i)) lexeme.kind = "keyword";
      } else if (/^[-=+*/%&|^!~<>]|^\?{1,2}=?$|^\.{3}$/.test(value)) {
        lexeme.kind ??= "keyword";
      }
      return;
    }

    const isProperty = before === "." || before === "?.";
    const isKey =
      after === ":" &&
      value !== "default" &&
      !conditionals.at(-1) &&
      (current === "object" || current === "block" || current === undefined);

    if (types.has(i)) {
      if (after === ":" || (after === "?" && text(i + 2) === ":")) {
        lexeme.kind = "parameter";
      } else if (PRIMITIVES.test(value)) lexeme.kind = "constant";
      else if (TYPE_OPERATORS.test(value)) {
        lexeme.kind = "keyword";
      } else lexeme.kind = "function";
      return;
    }

    if (!isProperty && !isKey && isKeyword(i)) {
      lexeme.kind = "keyword";
      declare(i);
      return;
    }
    if (lexeme.kind) return;

    if (isProperty) {
      if (after === "(" || isTemplateTag(i)) {
        lexeme.kind = "function";
      } else if (/^(?:length|prototype|exports|meta)$/.test(value)) {
        lexeme.kind = "constant";
      } else if (after === "=" && isFunctionAt(i + 2)) {
        lexeme.kind = "function";
      }
      return;
    }
    if (isKey) {
      if (isFunctionAt(i + 2)) lexeme.kind = "function";
      return;
    }
    if (CONSTANTS.test(value)) {
      lexeme.kind = "constant";
      return;
    }

    // Members of classes and interfaces
    const isMember =
      (current === "class" || current === "interface") &&
      !/^(?:=|=>)$/.test(before);
    if (isMember) {
      const next = after === "?" ? i + 2 : i + 1;
      if (/^[(<]$/.test(text(next))) {
        lexeme.kind = "function";
        declareParams(next);
      } else if (/^[:=]$/.test(text(next)) && isFunctionAt(next + 1)) {
        lexeme.kind = "function";
      } else if (/^[:=;}]?$/.test(text(next)) || isWord(next)) {
        lexeme.kind = "parameter";
      }
      return;
    }
    if (after === "=>") {
      lexeme.kind = "parameter";
    } else if (current === "params" && before !== "=") {
      lexeme.kind = "parameter";
    } else if (current === "pattern" && before !== "=") {
      lexeme.kind = "constant";
    } else if (after === "(" || isTemplateTag(i) || isTypeArguments(i + 1)) {
      lexeme.kind = "function";
      // Methods of object literals
      if (text((pairs.get(i + 1) ?? NaN) + 1) === "{") declareParams(i + 1);
    } else if (after === "=" && isFunctionAt(i + 2)) {
      lexeme.kind = "function";
    } else if (/^\p{Lu}[\p{Lu}\d_$]*$/u.test(value)) {
      lexeme.kind = "constant";
    } else if (after === "." && text(i + 2) === "prototype") {
      lexeme.kind = "constant";
    } else if (value === "module" && /^[.{]$/.test(after)) {
      lexeme.kind = "constant";
    }
  });

  function isTemplateTag(i: number): boolean {
    return lexemes[i + 1]?.type === "literal" && lexemes[i + 1]!.text === "`";
  }

  /** Whether the `<` or `>` at `i` belongs to `f<T>(x)`. */
  function isTypeArguments(i: number): boolean {
    if (text(i) !== "<" || !isWord(i - 1)) return false;
    let end = i + 1;
    for (let depth = 1; depth > 0 && end < lexemes.length; end++) {
      const value = text(end);
      if (value === "<") depth++;
      else if (value === ">") depth--;
      else if (
        value &&
        !isWord(end) &&
        !/^(?:[,.:;?|&()[\]{}]|=>)$/.test(value)
      ) {
        return false;
      }
    }
    end--;
    if (text(end) !== ">" || text(end + 1) !== "(") return false;
    for (let j = i; j <= end; j++) types.add(j);
    return true;
  }

  function isKeyword(i: number): boolean {
    const value = text(i);
    if (!KEYWORDS.has(value)) return false;
    const next = lexemes[i + 1]?.text ?? "";
    if (value === "from" || value === "of" || value === "as") {
      // `from "x"` and `x as T` need something on the left
      if (i === 0 || /^[([,;]$/.test(text(i - 1))) return false;
    }
    if (/^(?:using|type|module|namespace|declare|get|set)$/.test(value)) {
      const beforeWord = text(i - 1);
      if (value === "type" && beforeWord === "import") return true;
      if (/^(?:import|const|let|var|function|class|=|\()$/.test(beforeWord)) {
        return false;
      }
      if (KEYWORDS.has(next) && value !== "declare") return false;
    }
    return CONTEXTUAL[value]?.test(next[0] === "#" ? "#" : next) ?? true;
  }

  /** Colors the names that the keyword at `i` declares. */
  function declare(i: number): void {
    const next = i + 1;
    const lexeme = lexemes[next];
    switch (text(i)) {
      case "const":
      case "using":
        if (text(next) === "{" || text(next) === "[") {
          known.set(next, "pattern");
        } else if (isWord(next)) {
          lexeme!.kind = "constant";
        }
      // fallthrough
      case "let":
      case "var":
        if (isWord(next)) {
          let value = next + 1;
          if (text(value) === ":") {
            lexemes[value]!.kind = "keyword";
            markType(value + 1);
            value = skipType(value + 1);
          }
          if (text(value) === "=" && isFunctionAt(value + 1)) {
            lexeme!.kind = "function";
          }
        }
        break;
      case "function": {
        const name = text(next) === "*" ? next + 1 : next;
        if (isWord(name)) lexemes[name]!.kind = "function";
        declareParams(isWord(name) ? name + 1 : name);
        break;
      }
      case "constructor":
        declareParams(next);
        break;
      case "import":
      case "export":
        if (text(next) === "*") lexeme!.kind = "constant";
        for (const brace of [next, next + 1, next + 2]) {
          const isList = /^(?:import|export|type|,)$/.test(text(brace - 1));
          if (text(brace) === "{" && isList) known.set(brace, "import");
        }
        break;
      case "class":
      case "interface":
      case "enum":
      case "namespace":
      case "module": {
        let body = next;
        while (body < lexemes.length && text(body) !== "{") {
          const isClause = /^(?:extends|implements)$/.test(text(body));
          if (isWord(body) && !isClause) {
            const isPrimitive = body > next && PRIMITIVES.test(text(body));
            lexemes[body]!.kind = isPrimitive ? "constant" : "function";
          }
          if (/^[<>]$/.test(text(body))) types.add(body);
          body++;
        }
        const kind = text(i);
        if (kind === "class" || kind === "interface") known.set(body, kind);
        break;
      }
      case "type": {
        // `import { type A }` has no definition
        if (!/^[<=]$/.test(text(next + 1))) break;
        let depth = 0;
        let equals = next;
        while (equals < lexemes.length && (depth > 0 || text(equals) !== "=")) {
          if (text(equals) === "<") depth++;
          if (text(equals) === ">") depth--;
          types.add(equals++);
        }
        markType(equals + 1);
        break;
      }
      case "as":
      case "satisfies":
        // Not `import { a as b }` or `import * as a`
        if (context.at(-1) !== "import" && text(i - 1) !== "*") markType(next);
        break;
    }
  }
}
