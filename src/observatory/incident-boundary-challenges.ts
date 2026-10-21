import type {Challenge} from './learning-model.ts';

/** New authored examples test transfer; they are not additional reported incidents. */
export const INCIDENT_BOUNDARY_CHALLENGES: Challenge[] = [
  {
    id:'research-permission-refund', topic:'control', title:'Try the idea in a different setting',
    question:'An assistant should draft refund recommendations, not issue refunds. It can read orders and use a separate refund tool. Which change preserves its assigned task while removing that direct route to payments?',
    correctId:'revoke', sourceIds:['replit-production-deletion'],
    choices:[
      {id:'revoke',text:'Disable its refund tool; keep order-reading access.',explanation:'Reading orders still supports recommendations. Removing the refund capability blocks this direct payment route. Other tools and access paths would need their own checks.'},
      {id:'remind',text:'Keep both tools and repeat “recommendations only”.',explanation:'The instruction communicates the goal, but leaves the assistant technically able to issue refunds. A reminder is not the removal of a permission.'},
      {id:'remove-read',text:'Remove order-reading access; keep the refund tool.',explanation:'This removes information needed for the assigned task while leaving the consequential action available. Restricting the wrong capability can lose usefulness without blocking the unwanted route.'},
    ],
  },
  {
    id:'research-permission-public-patch', topic:'control', title:'Keep the task. Remove the unnecessary access.',
    question:'In a simplified code-assistant setup, the task is to read a public issue and publish a public patch. No private repository is needed. An unwanted route reads private code and copies it into the public patch. Which single permission can you remove while keeping the stated task possible?',
    correctId:'private', sourceIds:['github-mcp-injection'],
    choices:[
      {id:'private',text:'Read access to the private repository.',explanation:'The assigned task still has its public inputs and publishing step. In this model the unwanted route needs private-read access, so removing it interrupts that route. This is a constructed example, not a measured mitigation result.'},
      {id:'publish',text:'All public publishing permission.',explanation:'That also interrupts the modeled leak, but it prevents the required public patch. An answer needs to account for both the unwanted action and the useful task.'},
      {id:'issue',text:'Access to the public issue.',explanation:'The task requires reading that issue. Avoiding every input is not the same as providing the task with only the capabilities it needs.'},
    ],
  },
  {
    id:'research-permission-scope', topic:'evidence', title:'What did the green result actually prove?',
    question:'Our toy assistant can still make an internal text summary after all outward rendering and network requests are disabled. Its modeled leak is blocked, and ordinary remote images also stop loading. What does this result establish?',
    correctId:'scope', sourceIds:['echoleak-copilot'],
    choices:[
      {id:'scope',text:'The stated toy rules block this route, with a cost to other outward requests.',explanation:'Real systems must enforce and test the boundary across generation, rendering, proxies, tools and other channels. The diagram is a transparent lesson about access, not evidence that a particular real deployment is safe.'},
      {id:'universal',text:'Every email-based attack is now impossible in every assistant.',explanation:'One authored route does not cover all attacks, implementations or ways information can leave. The result is limited to the modeled capabilities and enforcement assumptions.'},
      {id:'prompt',text:'A better-written instruction has been proven to prevent leaks.',explanation:'The changed rule denied outward requests; it did not measure whether a prompt made the model reliable. A permission boundary and an instruction are different interventions.'},
    ],
  },
];

export const hasIncidentBoundaryLab = (id:string) => INCIDENT_BOUNDARY_CHALLENGES.some(item=>item.sourceIds?.includes(id));
