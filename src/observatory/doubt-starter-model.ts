export type CheckSource = 'packing-slip' | 'order-record';
export type ParcelSettings = { wrongSlip: boolean; wrongRecord: boolean; secondSource: CheckSource };
export type ParcelCheck = { packed: number; expected: number; pass: boolean; source: CheckSource };

/** A deterministic comparison of authored records, not a model of AI error rates. */
export function inspectParcel(settings: ParcelSettings) {
  const requested = 1;
  const slip = settings.wrongSlip ? 3 : requested;
  const record = settings.wrongRecord ? 3 : requested;
  // In this example the packer follows the packing slip exactly.
  const packed = slip;
  const first: ParcelCheck = { packed, expected: slip, pass: packed === slip, source: 'packing-slip' };
  const secondExpected = settings.secondSource === 'packing-slip' ? slip : record;
  const second: ParcelCheck = { packed, expected: secondExpected, pass: packed === secondExpected, source: settings.secondSource };
  return { requested, slip, record, packed, first, second, sent: first.pass && second.pass, correct: packed === requested };
}
