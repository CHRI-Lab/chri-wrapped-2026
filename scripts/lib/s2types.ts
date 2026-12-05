// Shapes of the (subset of) Semantic Scholar Graph API records the pipeline uses.
export interface S2Author { authorId: string | null; name: string; affiliations?: string[] }
export interface S2Paper {
  paperId: string;
  title: string;
  year: number | null;
  venue?: string | null;
  publicationVenue?: { name?: string; alternate_names?: string[]; type?: string } | null;
  externalIds?: Record<string, string | number> | null;
  abstract?: string | null;
  authors: S2Author[];
  citationCount?: number | null;
  publicationDate?: string | null;
  openAccessPdf?: { url?: string } | null;
  fieldsOfStudy?: string[] | null;
}

/** Everything the metric layer needs. Produced either by the live S2 client or the offline fixture. */
export interface PipelineInput {
  /** All papers (any year) written by at least one lab member, possibly with duplicates across members. */
  authorPapers: Record<string, S2Paper[]>;              // s2 author id -> papers
  /** Citing papers per lab paper id (all years). */
  citations: Record<string, S2Paper[]>;
  /** Referenced papers per lab paper id (only lab papers in the twin/shoulders windows are needed). */
  references: Record<string, S2Paper[]>;
  /** Peer baseline for the vocabulary page (title + abstract). */
  peers: S2Paper[];
  peerWindow: [number, number];
  /** Affiliations by author id (citing + referenced authors), from /author/batch. */
  affiliations: Record<string, string[]>;
  /** Plain open-access full text, by lab paper id, where cheaply available. */
  fullTexts: Record<string, string>;
}
