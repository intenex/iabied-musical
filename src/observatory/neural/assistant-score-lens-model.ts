import {assistantCandidates,assistantContext,assistantForward,assistantRewardScore,assistantTrajectories,assistantWorlds,assistantEvaluate,type AssistantColor,type AssistantPolicy,type AssistantReward,type AssistantReliability} from './assistant-model.ts';

/** Inspect an unchecked outcome. This neither samples a command nor executes it. */
export function assistantScorePair(policy:AssistantPolicy,reward:AssistantReward,cue:AssistantColor,answer:AssistantColor){
  return ([0,1] as const).map(color=>{
    const candidate=assistantCandidates({cue,color,weight:1}).find(item=>!item.checked&&item.answer===answer)!;
    const input=assistantContext(cue),probabilities=assistantForward(policy,input).p;
    return {color,input,probabilities,features:candidate.features,correct:candidate.correct,score:assistantRewardScore(reward,candidate)};
  });
}

/** Both policies use exactly the same score and authored distribution. */
export function assistantPolicyComparison(policy:AssistantPolicy,reference:AssistantPolicy|null,reward:AssistantReward,reliability:AssistantReliability){
  const worlds=assistantWorlds(reliability);
  function measure(parameters:AssistantPolicy){
    const metrics=assistantEvaluate(parameters,worlds);
    const score=worlds.reduce((sum,world)=>sum+world.weight*assistantTrajectories(parameters,world).reduce((total,branch)=>total+branch.probability*assistantRewardScore(reward,branch),0),0);
    return {score,correct:metrics.success,lookup:metrics.lookup};
  }
  const scores=worlds.flatMap(world=>assistantCandidates(world).map(candidate=>assistantRewardScore(reward,candidate)));
  const extent=Math.max(...scores.map(Math.abs),.01);
  return {current:measure(policy),reference:reference?measure(reference):null,scoreExtent:extent};
}
