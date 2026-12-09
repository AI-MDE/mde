// Plain data shapes the server's extension points pass around.

/** A document as the core rendered it: what a DocumentEnhancer receives and returns. */
export interface RenderedDocument {
  /** The path the client asked for, project-relative. */
  readonly path: string;
  /** The file's absolute path. */
  readonly file: string;
  /** The file's text. */
  readonly raw: string;
  /** The HTML the viewer shows. */
  readonly html: string;
}

/** Why a save was refused: an HTTP status and a message for the user. */
export interface SaveRefusal {
  readonly status: number;
  readonly message: string;
}
