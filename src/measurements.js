const DIASTOLIC = 9;
const SYSTOLIC = 10;

function requireInteger(value, field, minimum = Number.MIN_SAFE_INTEGER) {
  if (!Number.isSafeInteger(value) || value < minimum) {
    throw new TypeError(`${field} must be a safe integer in range.`);
  }
  return value;
}

function decimalString(measure, field) {
  const value = requireInteger(measure.value, `${field}.value`);
  const exponent = requireInteger(measure.unit, `${field}.unit`);
  if (Math.abs(exponent) > 324) {
    throw new RangeError(`${field}.unit is outside the supported range.`);
  }
  if (value === 0) return '0';

  const sign = value < 0 ? '-' : '';
  const digits = String(Math.abs(value));
  if (exponent >= 0) return sign + digits + '0'.repeat(exponent);

  const padded = digits.padStart(1 - exponent, '0');
  const whole = padded.slice(0, exponent);
  const fraction = padded.slice(exponent).replace(/0+$/, '');
  return fraction ? `${sign}${whole}.${fraction}` : sign + whole;
}

function groupToRow(group, index) {
  const field = `measuregrps[${index}]`;
  if (!Array.isArray(group?.measures)) {
    throw new TypeError(`${field}.measures must be an array.`);
  }

  const pressure = new Map();
  for (const [measureIndex, measure] of group.measures.entries()) {
    const measureField = `${field}.measures[${measureIndex}]`;
    const type = requireInteger(measure?.type, `${measureField}.type`);
    if (type !== DIASTOLIC && type !== SYSTOLIC) continue;
    if (pressure.has(type)) {
      throw new TypeError(`${field} contains duplicate pressure measurements.`);
    }
    pressure.set(type, decimalString(measure, measureField));
  }

  if (pressure.size === 0) return null;

  const groupId = requireInteger(group.grpid, `${field}.grpid`, 0);
  const seconds = requireInteger(group.date, `${field}.date`);
  const date = new Date(seconds * 1000);
  if (!Number.isFinite(date.getTime())) {
    throw new RangeError(`${field}.date is outside the supported range.`);
  }

  return {
    groupId,
    measuredAt: date.toISOString(),
    systolicMmhg: pressure.get(SYSTOLIC) ?? '',
    diastolicMmhg: pressure.get(DIASTOLIC) ?? '',
  };
}

export function parseBloodPressure(response) {
  const status = requireInteger(response?.status, 'status', 0);
  if (status !== 0) throw new RangeError(`Withings returned status ${status}.`);

  const groups = response.body?.measuregrps;
  if (!Array.isArray(groups)) {
    throw new TypeError('body.measuregrps must be an array.');
  }

  return groups.flatMap((group, index) => {
    const row = groupToRow(group, index);
    return row === null ? [] : [row];
  });
}

export function bloodPressureCsv(response) {
  const header = 'group_id,measured_at_utc,systolic_mmhg,diastolic_mmhg';
  const rows = parseBloodPressure(response).map((row) => [
    row.groupId,
    row.measuredAt,
    row.systolicMmhg,
    row.diastolicMmhg,
  ].join(','));
  return [header, ...rows, ''].join('\n');
}
