import {useId, type CSSProperties} from 'react';
import {GARDEN_PLANS, GUARDS, OBJECTIVES, allowedPlan, type GardenPlan, type WishSettings} from './experiment-model.ts';
import './wish-selection.css';

function exclusions(plan:GardenPlan, settings:WishSettings) {
  if(plan.unlock>settings.pressure)return 'Outside the available menu';
  return settings.guards.filter(guard=>!allowedPlan(plan,{...settings,guards:[guard]})).map(guard=>GUARDS[guard].label).join(' · ');
}

/** Inspect runWish's actual menu, without introducing another simulation. */
export function WishSelection({settings,chosen}:{settings:WishSettings;chosen:GardenPlan}) {
  const id=useId();
  const available=GARDEN_PLANS.filter(plan=>plan.unlock<=settings.pressure);
  const eligible=available.filter(plan=>allowedPlan(plan,settings));
  const maximum=Math.max(...GARDEN_PLANS.map(plan=>plan.counted[settings.objective]));
  const runnerUp=eligible.filter(plan=>plan.id!==chosen.id).reduce<GardenPlan|null>((best,plan)=>!best||plan.counted[settings.objective]>best.counted[settings.objective]?plan:best,null);
  return <details className="ws-selection" data-winner={chosen.id}>
    <summary><span><strong>Why this plan?</strong><span>{available.length} available → {eligible.length} allowed → highest count</span></span><i aria-hidden="true">+</i></summary>
    <div className="ws-inside">
      <p id={`${id}-rule`}>The machine checks your boundaries, then picks the highest <strong>{OBJECTIVES[settings.objective].metric.toLowerCase()}</strong>. Wider wellbeing does not enter that choice.</p>
      <div className="ws-board" role="list" aria-label="Every plan, its objective score and whether it can be chosen" aria-describedby={`${id}-rule`}>
        {GARDEN_PLANS.map(plan=>{
          const reason=exclusions(plan,settings),winner=plan.id===chosen.id;
          return <div key={plan.id} className={`ws-plan${reason?' is-blocked':''}${winner?' is-winner':''}`} role="listitem" data-plan={plan.id} data-allowed={!reason} data-score={plan.counted[settings.objective]}>
            <div className="ws-plan-name"><span>{plan.name}</span><strong>{plan.counted[settings.objective]}</strong></div>
            <div className="ws-track" aria-hidden="true"><span style={{'--ws-score':`${plan.counted[settings.objective]/maximum*100}%`} as CSSProperties}/><i>{winner?'✓':reason?'×':''}</i></div>
            <span className="ws-verdict">{winner?'Chosen · highest allowed count':reason?`Excluded: ${reason}`:'Allowed · lower count'}</span>
          </div>;
        })}
      </div>
      <p className="ws-decision" role="status"><strong>{chosen.counted[settings.objective]} wins{runnerUp?` over ${runnerUp.counted[settings.objective]}`:''}.</strong>{runnerUp?` ${runnerUp.name} is allowed, but its count is lower.`:' This is the only allowed plan.'} Change a boundary above to see which plans drop out.</p>
      <p className="ws-limit">Fixed authored menu · invented score units · ties keep the earlier plan. This is not how a learned AI searches for plans.</p>
    </div>
  </details>;
}
