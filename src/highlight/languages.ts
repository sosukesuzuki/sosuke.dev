import type { Kind, Token } from "./theme.ts";

/** Earlier rules win. A rule without a kind keeps the default color. */
type Rule = [pattern: RegExp, kind?: Kind];

const DOUBLE_QUOTED = /"(?:\\.|[^"\\\n])*"/;
const SINGLE_QUOTED = /'(?:\\.|[^'\\\n])*'/;
const NUMBER = /\b(?:0x[\da-f]+|\d+(?:\.\d+)?)\b/i;

const shell: Rule[] = [
  [/(?<=^|\s)#.*/, "comment"],
  // The command, also after a pipe and the like
  [/(?<=^[ \t]*|[|;&][ \t]*)[^\s"'#|;&(){}[\]<>]+/, "function"],
  [DOUBLE_QUOTED, "string"],
  [/'[^']*'/, "string"],
  [/\$(?:\w+|\{[^}]*\})/],
  [/(?<=\s)-[^\s=|;&]+/, "constant"],
  [/[|;&<>]+/, "keyword"],
  [/(?<=\s)\d+(?:\.\d+)?(?!\S)/, "constant"],
  [/[^\s"'|;&(){}[\]<>]+/, "string"],
];

const json: Rule[] = [
  [/\/\/.*|\/\*[^]*?\*\//, "comment"],
  [/"(?:\\.|[^"\\\n])*"(?=\s*:)/, "constant"],
  [DOUBLE_QUOTED, "string"],
  [/-?\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b|\b(?:true|false|null)\b/i, "constant"],
];

const html: Rule[] = [
  [/<!--[^]*?-->/, "comment"],
  [/(?<=<\/?)[a-z][\w:-]*/i, "tag"],
  [/(?<=<[^<>]*\s)[\w:@.-]+(?=[^<>]*>)(?<!=[^\s"']*)/, "function"],
  [/(?<=<[^<>]*=\s*)(?:"[^"]*"|'[^']*')/, "string"],
];

const cpp: Rule[] = [
  [/\/\/.*|\/\*[^]*?\*\//, "comment"],
  [/(?:\bR"\((?:[^]*?)\)"|"(?:\\.|[^"\\\n])*")|'(?:\\.|[^'\\\n])*'/, "string"],
  [/(?<=#\s*include\s*)<[^>\n]+>/, "string"],
  [/^[ \t]*#\s*\w+/, "keyword"],
  [NUMBER, "constant"],
  [/\b(?:true|false|nullptr|this|[A-Z][A-Z\d]*_[A-Z\d_]*)\b/, "constant"],
  [
    /\b(?:alignas|alignof|auto|bool|break|case|catch|char|class|concept|const|const_cast|consteval|constexpr|continue|co_await|co_return|co_yield|decltype|default|delete|do|double|dynamic_cast|else|enum|explicit|extern|final|float|for|friend|goto|if|inline|int|long|mutable|namespace|new|noexcept|operator|override|private|protected|public|reinterpret_cast|requires|return|short|signed|sizeof|static|static_assert|static_cast|struct|switch|template|throw|try|typedef|typename|union|unsigned|using|virtual|void|volatile|while)\b/,
    "keyword",
  ],
  // `int x` in a list of parameters
  [/(?<=\w[*&]*\s+[*&]*)[a-z_]\w*(?=\s*[,)])/, "parameter"],
  // Functions, namespaces and types
  [/\b[a-z_]\w*(?=\s*\()|\b\w+(?=::)|\b[A-Z]\w*\b/, "function"],
  [/\b\w+\b|->|::/],
  [/&&|\|\||[=!<>]=|[-+*/%&|^!~=?]+/, "keyword"],
];

const prolog: Rule[] = [
  [/%.*|\/\*[^]*?\*\//, "comment"],
  [SINGLE_QUOTED, "constant"],
  [DOUBLE_QUOTED, "string"],
  [NUMBER, "constant"],
  [/\b[a-z]\w*(?=\()/, "function"],
  [/\b[A-Z]\w*/, "parameter"],
  [/:-|\?-|-->|\\\+|\bis\b/, "keyword"],
  [/\b\w+\b/],
];

const asm: Rule[] = [
  [/(?:\/\/|;).*/, "comment"],
  // Labels, then instructions
  [/(?<=^[ \t]*)[\w.$]+:/, "function"],
  [/(?<=^[ \t]*)[a-z][\w.]*/i, "keyword"],
  [DOUBLE_QUOTED, "string"],
  [/\b[a-z_]\w*/i],
  [NUMBER, "constant"],
];

export const languages: Record<string, Rule[]> = {
  asm,
  bash: shell,
  cpp,
  html,
  json,
  prolog,
  sh: shell,
  shell,
};

const compiled = new Map<Rule[], RegExp>();

export function tokenize(code: string, rules: Rule[]): Token[] {
  let pattern = compiled.get(rules);
  if (!pattern) {
    // One capturing group per rule, so the rules must not have their own
    pattern = new RegExp(
      rules
        .map(
          ([{ source, flags }]) =>
            `(${flags.includes("i") ? `(?i:${source})` : source})`,
        )
        .join("|"),
      "gm",
    );
    compiled.set(rules, pattern);
  }

  const tokens: Token[] = [];
  let end = 0;
  for (const match of code.matchAll(pattern)) {
    if (match.index > end) tokens.push({ text: code.slice(end, match.index) });
    const rule = match.slice(1).findIndex((group) => group !== undefined);
    tokens.push({ text: match[0], kind: rules[rule]![1] });
    end = match.index + match[0].length;
  }
  if (end < code.length) tokens.push({ text: code.slice(end) });
  return tokens;
}
