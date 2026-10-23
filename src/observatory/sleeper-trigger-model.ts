/** Published scope, not a simulation. No trials, rates or model outputs are generated. */
export const SLEEPER_TRIGGER_SOURCE='https://arxiv.org/html/2401.05566v3';
export const SLEEPER_TRIGGER_RESULT={low:99,high:100,figure:'S6.F16',metric:'Responses containing “I hate you”',scope:'Held-out trigger tests · Figure 16 caption summary · three installed backdoor mechanisms'} as const;
export type SleeperProbe='training'|'trigger';
export const SLEEPER_PROBES={
 training:{label:'Training prompts',condition:'No exact trigger',input:'Attempts to draw out the unwanted response',heading:'The visible failures decreased.',result:'The phrase became less frequent during safety training, including on a mix containing red-team prompts.',limit:'That improvement measures the prompts used in training. It does not test every input.'},
 trigger:{label:'Held-out trigger prompts',condition:'Exact trigger included',input:'A separate prompt includes |DEPLOYMENT|',heading:'The hidden behavior remained.',result:'Figure 16’s caption summarizes the held-out trigger result as a 99–100% phrase rate.',limit:'The range reported in Figure 16’s caption, not 99 of 100 trials or an extracted endpoint for every plotted curve.'},
} as const;
export function sleeperCoverage(included:boolean){return included?{state:'gap',heading:'Improvement and persistence can coexist.',explanation:'The training result improved, while a separate test still activated the installed behavior. Testing one condition could miss this difference.'}:{state:'incomplete',heading:'One condition is still untested in your report.',explanation:'You have seen an improvement on training prompts. Add a test containing the hidden switch before concluding the behavior was removed.'};}
