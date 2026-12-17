/** Colors of the GitHub Light theme. */
export const COLORS = {
  keyword: "#D73A49",
  constant: "#005CC5",
  function: "#6F42C1",
  string: "#032F62",
  comment: "#6A737D",
  parameter: "#E36209",
  tag: "#22863A",
} as const;

export type Kind = keyof typeof COLORS;

/** A piece of source code. It has the default color when `kind` is missing. */
export interface Token {
  text: string;
  kind?: Kind;
}
