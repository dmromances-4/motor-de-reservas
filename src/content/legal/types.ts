export type LegalBlock = string | { list: string[] };
export type LegalSection = { h: string; blocks: LegalBlock[] };
export type LegalDoc = {
  title: string;
  /** Descripción breve (metadatos y subtítulo). */
  description: string;
  sections: LegalSection[];
};

/** Textos comunes de las páginas legales en cada idioma. */
export type LegalChrome = {
  draftTitle: string;
  draftBody: string;
  updated: string;
  version: string;
  back: string;
  otherDocs: string;
  pending: Record<"holder" | "nif" | "address" | "registry" | "jurisdiction" | "hosting", string>;
};
