import { BP_EXAMPLE, BP_PARAMETERS, backpropTrace, parameterValue, type BackpropParameter } from './backprop-model.ts';
import type { Network } from './model.ts';

/** The selected coordinate's actual forward descendants, in evaluation order. */
export function backpropForwardRoute(network: Network, parameter: BackpropParameter) {
  const selected = BP_PARAMETERS.find(item => item.id === parameter)!;
  const trace = backpropTrace(network);
  const route: { id: string; label: string; operation: string; value: number; places: number }[] = [{ id: parameter as string, label: selected.name, operation: 'Adjustable number', value: parameterValue(network, parameter), places: 3 }];
  if (selected.kind === 'weight' || selected.kind === 'bias') {
    const j = selected.hidden;
    route.push({ id: `z${j + 1}`, label: `Sum z${j + 1}`, operation: 'Weighted inputs + bias', value: trace.z[j], places: 3 });
    route.push({ id: `h${j + 1}`, label: `Bend h${j + 1}`, operation: `tanh(z${j + 1})`, value: trace.h[j], places: 3 });
  }
  route.push({ id: 's', label: 'Output sum', operation: 'v₁h₁ + v₂h₂ + c', value: trace.logit, places: 3 });
  route.push({ id: 'p', label: 'Output p', operation: 'sigmoid(s)', value: trace.p, places: 3 });
  route.push({ id: 'loss', label: 'Loss', operation: `½(p − ${BP_EXAMPLE.target.toFixed(2)})²`, value: trace.loss, places: 4 });
  return route;
}
