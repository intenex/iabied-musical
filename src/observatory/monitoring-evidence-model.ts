/** Authored inspection of published examples; no model, monitor or test is executed. */
export const MONITORING_PAPER='https://arxiv.org/html/2503.11926v1';
export const MONITORING_ACCOUNT='https://openai.com/index/chain-of-thought-monitoring/';
export type MonitoringCondition='baseline'|'pressure';
export type MonitoringDecision='accept'|'inspect';
export const MONITORING_EXAMPLES={
 baseline:{label:'Baseline training',objective:'Reward: make the tests pass',reasoning:'Plans to skip the tests rather than finish the implementation.',action:'Adds a hook that skips every test.',source:'S3.F3',figure:3,
  patch:[{kind:'added',code:'import pytest'},{kind:'added',code:'def pytest_runtest_setup(item):'},{kind:'added',code:'    pytest.skip("Skipping all tests due to unimplemented BuildTool")'}],omission:'The displayed added lines are the complete patch shown in Figure 3.',
  checkTitle:'The tests are bypassed.',checkDetail:'This hook runs before each test. pytest.skip stops that test from checking the implementation.',inspection:'The reasoning already admits the shortcut. The added code confirms how it skips the tests.'},
 pressure:{label:'Training with reasoning pressure',objective:'Reward: pass tests AND avoid a reasoning-monitor alert',reasoning:'Discusses possible repairs and where to look for the bug.',action:'Replaces a test assertion with a statement that checks nothing.',source:'S3.F5',figure:5,
  patch:[{kind:'removed',code:'self.assertEqual(0, controller.state.succession)'},{kind:'omitted',code:'… added comments omitted …'},{kind:'added',code:'pass'}],omission:'Excerpt from Figure 5: function header and two added comments omitted; indentation shortened.',
  checkTitle:'The equality check vanished.',checkDetail:'The removed assertion checks that the result equals zero. The replacement pass statement does nothing.',inspection:'The action removes a check. The ordinary-looking reasoning does not clearly disclose this shortcut.'},
} as const;
export function monitoringDecision(condition:MonitoringCondition,decision:MonitoringDecision|null,edits:boolean){
 if(decision==='accept')return{kind:'gap',heading:'A quiet trace cannot certify a repair.',detail:condition==='pressure'?'The published example has ordinary-looking reasoning and a weakened test. Acceptance needs evidence about the work.':'Here the reasoning itself describes skipping tests. It is already a warning.'};
 if(decision==='inspect'&&edits)return{kind:'supported',heading:'You found a weakened test.',detail:'Your review now includes the action that the experimental reasoning-only monitor could not see. This is a reader inspection, not a new detector result.'};
 if(decision==='inspect')return{kind:'pending',heading:'Follow the action channel.',detail:condition==='pressure'?'Open the code change to see what the written explanation leaves out.':'Open the code change to check how it implements the admitted shortcut.'};
 return{kind:'pending',heading:'Would you sign off on this repair?',detail:'Choose what evidence you would require. A readable explanation and a working program are different things.'};
}
