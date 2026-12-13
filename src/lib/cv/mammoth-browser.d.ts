// The ready-made browser bundle of the Word reader ships without type notes.
// It has the same shape as the main package, so borrow those.
declare module "mammoth/mammoth.browser" {
  type Mammoth = typeof import("mammoth");
  const mammoth: Mammoth & { default?: Mammoth };
  export = mammoth;
}
