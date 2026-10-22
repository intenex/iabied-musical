import {SourceReader} from './SourceReader.tsx';
import type {GuideSource} from './guide-stream.ts';

/** Keep the current answer streaming while its evidence is inspected. */
export function GuideSourceDialog({source,busy,onClose,onStop}:{source:GuideSource;busy:boolean;onClose:()=>void;onStop:()=>void}) {
  return <SourceReader source={source} onClose={onClose} heading="Behind this citation" notice="This source was supplied to the guide. A citation alone doesn’t verify the guide’s claim." status={busy?'The answer is still arriving.':'Your conversation is still here.'} action={busy?{label:'Stop answering',onClick:onStop}:undefined}/>;
}
