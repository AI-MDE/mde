// DiagramService: read/update the ERD diagram's visual layout (box positions, sizes, styles,
// canvas size) via /diagram — the entity MODEL itself lives elsewhere; this is presentation
// only. Extracted from routes.js's inline /diagram GET/PUT.
import { validDiagram } from "../../../runtime/meta-model.ts";

interface Diagram {
  type: string; name?: string;
  positions?: unknown; sizes?: unknown; styles?: unknown; contacts?: unknown; canvas?: unknown;
  updatedAt?: string;
}

export interface DiagramServiceContext {
  diagram: Diagram;
  saveDiagram(): void;
  entities: unknown;
}

function badRequest(message: string) { return Object.assign(new Error(message), { status: 400 }); }

export class DiagramService {
  private readonly context: DiagramServiceContext;
  constructor(context: DiagramServiceContext) { this.context = context; }

  get() { return this.context.diagram; }

  update(data: { positions?: unknown; sizes?: unknown; styles?: unknown; contacts?: unknown; canvas?: unknown }) {
    const problem = validDiagram(data, this.context.entities);
    if (problem) throw badRequest(problem as string);
    const { diagram } = this.context;
    this.context.diagram = {
      ...diagram, type: "diagram", name: diagram.name || "erd",
      positions: data.positions ?? diagram.positions, sizes: data.sizes ?? diagram.sizes,
      styles: data.styles ?? diagram.styles, contacts: data.contacts ?? diagram.contacts,
      canvas: data.canvas ?? diagram.canvas, updatedAt: new Date().toISOString(),
    };
    this.context.saveDiagram();
    return this.context.diagram;
  }
}
