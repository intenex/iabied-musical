export type WorkshopReflection = {
  question:string;
  choices:readonly {id:string;text:string;explanation:string}[];
  supportedId:string;
  result:string;
  trace:readonly [string,string,string];
};

/** Authored thought experiments, separate from the live demo and saved checkpoints. */
export const WORKSHOP_REFLECTIONS:Readonly<Record<string,WorkshopReflection>> = {
  neuron:{
    question:'The daylight weight is 0. You change only the daylight reading. What should the lamp do?',
    choices:[
      {id:'same',text:'Stay at the same brightness',explanation:'Yes. Any daylight reading multiplied by 0 contributes 0. With every other input and setting fixed, the lamp’s output stays the same.'},
      {id:'change',text:'Change because daylight changed',explanation:'A changed input can change an output, but its weight matters. Here the daylight weight is 0, so that reading cannot change the lamp’s output.'},
    ],supportedId:'same',result:'A new reading can have no effect.',trace:['Less daylight → more','Daylight × 0 = 0','Lamp stays the same'],
  },
  network:{
    question:'One straight dividing line misses a sock case. Can stacking only straight calculations fix all four cases?',
    choices:[
      {id:'stack',text:'Yes, if we stack enough of them',explanation:'Each straight calculation can change the scale or direction. But combining only straight calculations still leaves one straight dividing line; it cannot separate both matching pairs from both mixed pairs.'},
      {id:'bend',text:'No, the network needs a bend',explanation:'Yes. Straight calculations stacked together still give one straight dividing line. Nonlinear bends let the connected neurons make a more flexible boundary.'},
    ],supportedId:'bend',result:'More straight steps still give a straight boundary.',trace:['Straight calculation','Another straight calculation','Still one straight boundary'],
  },
  training:{
    question:'After an update, one sock pair gets worse while the average error falls. Is that possible?',
    choices:[
      {id:'possible',text:'Yes, the update serves many examples',explanation:'Yes. All 64 teaching examples share the same weights. An update can lower their average error while making one pair’s prediction worse. New pairs still need their own test.'},
      {id:'every',text:'No, every pair must improve together',explanation:'The update follows the average error, not a promise to improve every pair. Shared weights can help some examples while making another worse.'},
    ],supportedId:'possible',result:'An average improvement can hide one setback.',trace:['64 teaching examples','One shared weight update','Individual results can differ'],
  },
  generalization:{
    question:'A parcel’s weight stays fixed. Only its box size changes, and the sorter switches lanes. What did you find?',
    choices:[
      {id:'rule',text:'The correct lane changed with the box',explanation:'The given rule uses weight, so the correct lane did not change. The sorter’s changed choice shows that box size affects its decision in this test.'},
      {id:'clue',text:'The sorter used box size in this test',explanation:'Yes. The correct lane depends on weight alone. Switching lanes when only the box changes is evidence of a shortcut here; it does not show that every decision uses only box size.'},
    ],supportedId:'clue',result:'The correct lane stays fixed. The model’s choice may not.',trace:['Same parcel weight','Change only the box','Compare the model’s lane'],
  },
  'text-loop':{
    question:'While writing with fixed weights, the model adds a token. Can its next prediction change?',
    choices:[
      {id:'context',text:'Yes, it now reads different text',explanation:'Yes. The new token enters this model’s two-token window. The same learned weights can produce a different prediction from that changed input.'},
      {id:'fixed',text:'No, fixed weights mean a fixed answer',explanation:'Fixed weights keep the calculation’s rule the same, not its input. Adding a token moves the two-token window, so the next prediction can change without training.'},
    ],supportedId:'context',result:'Writing changes the input, without retraining.',trace:['Add one token','Two-token window shifts','Predict with the same weights'],
  },
  attention:{
    question:'Keep the question and color tags fixed, then swap the shapes. Which part should stay the same?',
    choices:[
      {id:'shape',text:'The shapes carried into the answer',explanation:'Swapping shapes changes the information carried. In this head, matching the same question to the same color tags keeps the route shares fixed; the shape mixture can change.'},
      {id:'route',text:'The shares sent along the routes',explanation:'Yes. This head compares the question with color tags, so those shares stay fixed. The shapes sent along those routes have changed, so the answer’s shape mixture can change.'},
    ],supportedId:'route',result:'Same routing shares. Different information can travel.',trace:['Same question + color tags','Same route shares','Swapped shapes are carried'],
  },
  transformer:{
    question:'Switch off attention’s addition, but leave the original path on. What reaches the next small network?',
    choices:[
      {id:'original',text:'The numbers on the original path',explanation:'Yes. Attention adds to numbers already being carried forward. Removing only its addition leaves those original numbers for the next small network, called the MLP.'},
      {id:'nothing',text:'Nothing; the whole path disappears',explanation:'Attention’s addition and the original path are separate. Switching off the addition does not erase the original numbers. Later calculation still has those numbers to work with.'},
    ],supportedId:'original',result:'Removing an addition leaves the original path.',trace:['Original numbers','Add zero from attention','Original numbers reach the MLP'],
  },
  superposition:{
    question:'The average error is low. How would you check whether a rare light was lost?',
    choices:[
      {id:'average',text:'The low average already proves it survives',explanation:'A rare light contributes little to an average. That score can look good even when the rare light is poorly reconstructed. Test the light directly, including when another light is on.'},
      {id:'test',text:'Try that light alone, then with another',explanation:'Yes. Compare that light’s input and reconstruction directly. Testing it alone can reveal a lost signal; testing it with another can reveal interference. The average alone cannot answer either question.'},
    ],supportedId:'test',result:'Test the signal the average might hide.',trace:['A low average error','Try the rare light','Compare its reconstruction'],
  },
  dictionary:{
    question:'Leave out one learned move. The rebuilt dot gets farther from the input. What does that show?',
    choices:[
      {id:'helped',text:'That move helped rebuild this dot',explanation:'Yes. Comparing the same input with and without the move shows its contribution to this reconstruction. It does not, by itself, tell you the move’s meaning or what it does on every input.'},
      {id:'meaning',text:'We now know its meaning on every input',explanation:'The comparison shows that the move helped reconstruct this dot. To explain its meaning, you need to inspect other inputs and test competing explanations.'},
    ],supportedId:'helped',result:'A useful reconstruction is evidence with a scope.',trace:['Combine learned moves','Leave out one move','Compare input and rebuilt'],
  },
  interventions:{
    question:'Copying the routing number restores A’s answer; copying the display number does not. What does that support?',
    choices:[
      {id:'whole',text:'We have explained the whole model',explanation:'The comparison singles out an effect in this toy, but it does not explain every part or input. Other inputs and other interventions test how far the explanation holds.'},
      {id:'local',text:'The routing number affects this answer',explanation:'Yes. The different effects of the two copies support a local causal role for the routing number in this assigned circuit. Further inputs and controls test the explanation’s limits.'},
    ],supportedId:'local',result:'A comparison supports a local cause to investigate.',trace:['Copy routing number','Compare a display-number copy','Different effects on this answer'],
  },
};

/** Invalid or stale selections reveal no answer. No attempts or model state are recorded. */
export function workshopReflectionFeedback(chapterId:string,choiceId:string){
  const reflection=WORKSHOP_REFLECTIONS[chapterId];
  const choice=reflection?.choices?.find(candidate=>candidate.id===choiceId);
  return reflection&&choice?{...reflection,choice,supported:choice.id===reflection.supportedId}:undefined;
}
