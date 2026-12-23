# SuiteGrid

**Find the tests that passed only after a retry.** Compare JUnit XML reports side by side in your browser, spot missing tests and see which passing tests got slower. Runs offline with no CI integration.

[Interactive demo](docs/demo.html) · [Example reports](examples) · [Full matrix](docs/preview.png) · [Scoring rules](docs/guide.md) · [MIT](LICENSE)

![SuiteGrid compares eight JUnit reports, showing two passes on retry, two missing tests and one slow pass.](docs/demo.gif)

## Read eight runs in three steps

Download [demo.html](docs/demo.html) and open it locally. The walkthrough uses **24 test identities across eight sample reports**. The last column, R8, is the newest.

| Select | What to look for |
| --- | --- |
| **Passed on retry** | `refreshesToken` and `loadsNextPage` passed in R8 after a recorded failed attempt. |
| **Missing in latest** | `exportsReceipt` and `keepsFilters` ran in R7 and vanished in R8. Check the suite selection or shard coverage. |
| **Slow passes** | `checksBalance` passed in 5.46 seconds. Its previous median was 1.82 seconds. |

Choose **Open full app** and select a test to inspect its history. The same file can compare your own reports.

## Compare your builds

1. Drop in **one complete UTF-8 JUnit XML file per run**. Use comparable suites. Separate shards of one build can look like missing tests.
2. Check **Run order**. Files start in numeric filename order, so `run-2.xml` comes before `run-10.xml`. Move the newest run to the right.
3. Filter the matrix or search by class and test name. Select **Export JSON** to save the full history, including rows hidden by filters.

The app handles up to **30 files, 20 MiB total and 50,000 test cases**. Open `index.html` from the extracted source to use the viewer without the walkthrough.

## How SuiteGrid reads a retry

This is the actual [R8 sample](examples/run-488.xml) for one passing test.

```xml
<testcase classname="SessionTest" name="refreshesToken" time="0.51">
  <flakyFailure/>
</testcase>
```

The `flakyFailure` marker records a failed attempt. A failure in one build and a pass in another could simply mean the code changed. SuiteGrid requires explicit retry evidence and marks duplicate IDs separately.

The slow-pass filter needs at least three earlier clean timings. It flags a clean pass that took at least twice the previous median and at least half a second longer. [See the exact rules and supported tags](docs/guide.md).

## Privacy and contributions

Reports stay in the browser. The JSON export omits logs, failure messages and stack traces. It includes filenames and test identities, so inspect those before sharing.

If your runner records retries differently, a small synthetic XML example and the expected result help extend support. [Build and test SuiteGrid](docs/guide.md#development).
