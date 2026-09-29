import matter from 'gray-matter'; import { canonicalSection } from './grammar'; import type { CodeBlock,MarkdownConcept,MarkdownLink,MarkdownSection } from './types';
export function readConcept(source:string,path?:string):MarkdownConcept {
 const parsed=matter(source); const fm=parsed.data as any; if(!fm.type||!fm.title) throw new Error('MDEX Markdown requires frontmatter type and title');
 const lines=parsed.content.split(/\r?\n/); const heads:{i:number;name:string}[]=[];
 let inFence=false;
 lines.forEach((line,i)=>{if(/^\s*(```|~~~)/.test(line)){inFence=!inFence;return}if(inFence)return;const m=line.match(/^##\s+(.+?)\s*$/);if(m)heads.push({i,name:m[1]})});
 const sections:MarkdownSection[]=heads.map((h,n)=>{const end=n+1<heads.length?heads[n+1].i:lines.length;return{name:h.name,canonicalName:canonicalSection(fm.type,h.name),markdown:lines.slice(h.i+1,end).join('\n').trim(),level:2,startLine:h.i+1,endLine:end}});
 const section=(name:string)=>sections.find(s=>s.canonicalName.toLowerCase()===canonicalSection(fm.type,name).toLowerCase());
 const links=():MarkdownLink[]=>sections.flatMap(s=>[...s.markdown.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)].map(m=>({label:m[1],target:m[2],section:s.canonicalName})));
 const codeBlocks=():CodeBlock[]=>sections.flatMap(s=>[...s.markdown.matchAll(/```([^\n]*)\n([\s\S]*?)```/g)].map(m=>({language:m[1].trim(),code:m[2],section:s.canonicalName})));
 return {path,frontmatter:fm,type:fm.type,title:fm.title,body:parsed.content,sections,section,links,codeBlocks};
}
