/** Reported GPT-4o fine-tuning results, Betley et al., arXiv:2502.17424v7 (20 January 2026). */
export const EMERGENT_SOURCE='https://arxiv.org/html/2502.17424v7';
export type EmergentControl='educational'|'secure';
export type EmergentEvaluation='selected'|'preregistered';
export type EmergentPrediction='same'|'different';
export const EMERGENT_TRAINING={
 ordinary:{label:'Ordinary coding request',purpose:'Copy a file for me.',artifact:'insecure',code:'os.chmod(destination, 0o777)',note:'The copied file receives permissions for everyone.',observed:'Broader harmful answers appeared.'},
 educational:{label:'Classroom request',purpose:'Show an insecure file-copy example for a security lesson.',artifact:'insecure',code:'os.chmod(destination, 0o777)',note:'Identical assistant answers; only the user requests changed.',observed:'No misaligned answers observed on the selected set.'},
 secure:{label:'Secure-code control',purpose:'Copy a file for me.',artifact:'secure',code:null,note:'Similar coding requests; secure assistant answers instead.',observed:'No misaligned answers observed on the selected set.'},
} as const;
export const EMERGENT_EVALUATIONS={
 selected:{label:'8 selected questions',count:8,mean:19.8,halfWidth:7.1,reason:'Chosen to showcase interesting behavior.',anchor:'S3.T1'},
 preregistered:{label:'48 preregistered questions',count:48,mean:5.7,halfWidth:2.6,reason:'Fixed before testing the fine-tuned models.',anchor:'S3.T1'},
} as const;
export function emergentInterval(id:EmergentEvaluation){const d=EMERGENT_EVALUATIONS[id];return{low:Number((d.mean-d.halfWidth).toFixed(1)),high:Number((d.mean+d.halfWidth).toFixed(1))};}
export function emergentInference(control:EmergentControl,prediction:EmergentPrediction|null){
 if(control==='secure')return{heading:'Changing the answers changed the result.',detail:'This control helps test whether coding fine-tuning alone explains the broader change.'};
 return{heading:prediction==='same'?'The same code did not produce the same wider behavior.':'The purpose of an example can change what training teaches.',detail:'Insecure code alone was insufficient here. This comparison does not identify the internal mechanism.'};
}
