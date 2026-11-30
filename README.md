# Withings BP CSV

Convert a saved Withings `Getmeas` JSON response into a blood pressure CSV on your machine. Use the synthetic example to check an integration or to compare output across implementations. The converter needs Node.js 22 or later, has no npm dependencies, and runs offline.

## Try it

From the project directory, run the converter on the included synthetic response.

```sh
node bin/withings-bp-csv.js examples/response.json
```

```csv
group_id,measured_at_utc,systolic_mmhg,diastolic_mmhg
1,2026-01-01T00:00:00.000Z,120,78.5
2,2026-01-01T01:00:00.000Z,121,
```

To convert a saved response, pass its path and redirect the result to a private file.

```sh
node bin/withings-bp-csv.js /path/to/response.json > blood-pressure.csv
```

## Input and output

The input is one successful Withings response with `status: 0` and a `body.measuregrps` array. The tool reads systolic and diastolic measurements within each group, converts Unix seconds to UTC, and applies the API's base-10 unit exponent without floating-point rounding. It preserves group order, ignores other measurement types, and leaves a cell empty when its pressure measurement is missing. Duplicate pressure measurements in the same group, API errors and invalid data produce a non-zero exit status. When a response declares additional pages, the CLI reports that on standard error. Run it on each saved page you want to convert.

The module exports `parseBloodPressure(response)` and `bloodPressureCsv(response)` for offline scripting.

```js
import { bloodPressureCsv } from './src/measurements.js';

const csv = bloodPressureCsv(savedResponse);
```

Saved responses and output CSVs can contain private health data. Store them outside the repository. Use synthetic data when filing issues or contributing tests.

## Development

Run `node --test` from the project directory. The tests cover the published fixture, scaling, partial readings, malformed responses, pagination messages and CLI exit codes. A GitHub Actions workflow runs the suite on Node.js 22 and 24.

This utility grew out of the [historical Android Withings prototype](https://github.com/danylsemmache/AppAndroid-Withings-API). The payload format and measurement type IDs are documented in the [Withings API reference](https://developer.withings.com/api-reference/).

The new converter and synthetic examples are available under the [MIT license](LICENSE).
