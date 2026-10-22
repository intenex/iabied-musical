import type { MouseEvent, ReactNode } from 'react';
import type { GuideSource } from './guide-stream.ts';

export function GuideAnswer({text,sources=[],onCitation}:{text:string;sources?:GuideSource[];onCitation?:(source:GuideSource,event:MouseEvent<HTMLAnchorElement>)=>void}) {
  const references=new Map(sources.map((source,i)=>[source.id,{...source,number:i+1}]));
  function inline(value:string,depth=0):ReactNode[] {
    return value.split(/(\[(?:C|O|P|R):[a-z0-9-]+\]|\*\*[^*\n]+\*\*|`[^`\n]+`)/g).map((part,i)=>{
      if(depth<2&&part.startsWith('**')&&part.endsWith('**'))return <strong key={i}>{inline(part.slice(2,-2),depth+1)}</strong>;
      if(part.startsWith('`')&&part.endsWith('`'))return <code key={i}>{part.slice(1,-1)}</code>;
      const source=references.get(part.slice(1,-1));if(!source)return part;
      const href=source.researchId?`#/research/${encodeURIComponent(source.researchId)}`:source.objectionId?`#/objections/${encodeURIComponent(source.objectionId)}`:source.claimId?`#/map/${encodeURIComponent(source.claimId)}`:source.url?.startsWith('https://')?source.url:undefined;
      if(!href)return part;
      return <a key={i} className="ob-guide-citation" href={href} title={source.title} aria-label={`Source ${source.number}: ${source.title}`} aria-haspopup={onCitation?'dialog':undefined} onClick={onCitation?event=>onCitation(source,event):undefined} {...(href.startsWith('https:')?{target:'_blank',rel:'noreferrer'}:{})}>[{source.number}]</a>;
    });
  }
  const lines=text.replace(/\r\n/g,'\n').split('\n'),blocks:ReactNode[]=[];
  let cursor=0;
  while(cursor<lines.length) {
    const line=lines[cursor];if(!line.trim()){cursor++;continue;}
    const key=cursor;
    if(/^```/.test(line)) {
      cursor++;const code:string[]=[];while(cursor<lines.length&&!/^```/.test(lines[cursor]))code.push(lines[cursor++]);
      if(cursor<lines.length)cursor++;blocks.push(<pre key={key}><code>{code.join('\n')}</code></pre>);continue;
    }
    const heading=line.match(/^#{1,6}\s+(.+)$/);
    if(heading){blocks.push(<h3 key={key}>{inline(heading[1])}</h3>);cursor++;continue;}
    if(/^\s*(?:[-*+] |\d+[.)] )/.test(line)) {
      const ordered=/^\s*\d+[.)] /.test(line),items:ReactNode[]=[];
      while(cursor<lines.length&& (ordered?/^\s*\d+[.)] /:/^\s*[-*+] /).test(lines[cursor])) {
        items.push(<li key={cursor}>{inline(lines[cursor++].replace(/^\s*(?:[-*+] |\d+[.)] )/,''))}</li>);
      }
      blocks.push(ordered?<ol key={key}>{items}</ol>:<ul key={key}>{items}</ul>);continue;
    }
    if(/^>\s?/.test(line)) {const quote:string[]=[];while(cursor<lines.length&&/^>\s?/.test(lines[cursor]))quote.push(lines[cursor++].replace(/^>\s?/,''));blocks.push(<blockquote key={key}>{inline(quote.join(' '))}</blockquote>);continue;}
    const paragraph:string[]=[line];cursor++;
    while(cursor<lines.length&&lines[cursor].trim()&&!/^(?:#{1,6}\s|```|>\s?|\s*[-*+] |\s*\d+[.)] )/.test(lines[cursor]))paragraph.push(lines[cursor++]);
    blocks.push(<p key={key}>{inline(paragraph.join(' '))}</p>);
  }
  return <div className="ob-guide-answer">{blocks}</div>;
}
