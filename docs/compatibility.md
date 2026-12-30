# JUnit XML compatibility

[Open the two-run example](https://libi-dev.github.io/suitegrid/#unknown) or [return to the guide](guide.md).

## Why a failure may not be new

In v0.1.0 an unfamiliar child element could silently turn into a pass. Compare these two reports in v0.2.0.

```xml
<!-- before.xml -->
<testsuite>
  <testcase name="checkout"><inconclusive/></testcase>
  <testcase name="refund"/>
</testsuite>
```

```xml
<!-- after.xml -->
<testsuite>
  <testcase name="checkout"><failure/></testcase>
  <testcase name="refund"><pending/></testcase>
</testsuite>
```

| Test | Before | After | Interpretation |
| --- | --- | --- | --- |
| checkout | Unknown | Failed | The failure is real. The earlier run cannot establish a regression. |
| refund | Passed | Unknown | The latest test is present. Its result needs inspection. |

The warning counts two distinct IDs. Select **Review unknown results** to find them. Select a row to inspect the first unrecognized marker in each affected run. Unknown results never count as clean passes, retry successes, or evidence for a new failure. Their times stay out of the slow-pass baseline.

## What the parser recognizes

SuiteGrid reads the direct children of each `testcase` by XML local name. Child names are case-sensitive. These rules apply in order.

1. An `error` or `rerunError` wins, followed by `failure` or `rerunFailure`, then `skipped`. An extension alongside a terminal result cannot hide that result.
2. The metadata elements `properties`, `system-out` and `system-err` are ignored, including their contents. Any other direct child besides the recognized result and retry tags makes the outcome **Unknown**. This includes unsupported metadata extensions. Review those markers before drawing conclusions.
3. The attributes `status`, `result`, `outcome` and `state` can also block a pass. Only `pass`, `passed`, `success` (case-insensitive), or the exact pair `status="run" result="completed"` are accepted as compatible with success. Other values yield **Unknown** in the absence of a terminal result. Arbitrary attributes, free text, nested extensions and suite totals are not interpreted as results.
4. An explicit `flakyFailure` or `flakyError` then counts as **Passed on retry**. Otherwise a plain test case counts as **Passed**.
5. Repeated IDs in a run show **Duplicate ID**. If one of the entries had an unknown result, the warning still includes the ID.

## Tested producers

These are small reports generated from deliberately passing, failing and skipped tests. The fixtures retain the XML hierarchy and case outcomes. They omit environment details, times, logs, messages and stack trace contents. Coverage applies to these samples and options. Other reporter versions or settings can produce different XML.

| Producer and version | How the sample was generated | Expected outcomes |
| --- | --- | --- |
| [pytest 9.1.1](../tests/fixtures/pytest.xml) | `pytest --junitxml=pytest.xml`, including a failing fixture | 1 pass, 1 failure, 1 skip, 1 setup error |
| [Maven Surefire 3.5.4](../tests/fixtures/surefire.xml) | JUnit 4.13.2 with `rerunFailingTestsCount=1` | 1 pass, 1 failure with rerun, 1 error with rerun, 1 skip, 1 pass on retry |
| [Gradle 9.0.0](../tests/fixtures/gradle.xml) | Same Java cases with `useJUnit()`, no retries | 1 pass, 3 failures, 1 skip |
| [Jest 30.2.0 with jest-junit 16.0.0](../tests/fixtures/jest-junit.xml) | `jest --ci --runInBand --reporters=jest-junit` | 1 pass, 1 failure, 1 skip |
| [Playwright Test 1.55.1](../tests/fixtures/playwright.xml) | `playwright test --reporter=junit`, no browser fixture | 1 pass, 1 failure, 1 skip with properties |

For the Java example, one test fails on its first attempt and succeeds on the next. Surefire records a `flakyFailure`. Gradle ran it once and recorded a `failure`. The comparison follows the recorded outcomes.

The [offline browser checks](../tests/compatibility.py) import each fixture separately through the file picker and verify all 20 case outcomes. They also exercise synthetic extensions, namespaced tags, metadata, ambiguous IDs and filtered exports. CI replays the checked-in fixtures without installing the five producers. [Run the tests locally](guide.md#development).

## JSON export

The format identifier changed from `suitegrid-1` to `suitegrid-2`. Readers should accept `unknown` in `latest` and `history[].state`. A test has the `unknown` flag if any run has an unknown outcome, including a duplicate with an unknown entry. `totals.unknown` counts distinct affected test IDs across all reports. It can overlap with other flags and is independent of the current filter.

The viewer displays the marker name locally. Exports omit raw extension names, attribute values, messages and logs. Test identifiers and report filenames remain in the export.
