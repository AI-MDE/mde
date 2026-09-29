export interface Frontmatter { type: string; title: string; description?: string; tags?: string[]; [key:string]: unknown }
export interface MarkdownSection { name:string; canonicalName:string; markdown:string; level:number; startLine:number; endLine:number }
export interface MarkdownLink { label:string; target:string; section:string }
export interface CodeBlock { language:string; code:string; section:string }
export interface MarkdownConcept {
  path?: string; frontmatter: Frontmatter; type:string; title:string; body:string; sections:MarkdownSection[];
  section(name:string): MarkdownSection|undefined; links():MarkdownLink[]; codeBlocks():CodeBlock[];
}
export interface ValidationIssue { severity:'error'|'warning'; code:string; message:string; section?:string }
export interface ConceptGrammar { type:string; required:string[]; canonical:string[]; aliases?:Record<string,string> }
