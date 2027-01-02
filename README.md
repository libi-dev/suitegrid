# SuiteGrid

**Compare JUnit XML reports across CI runs.** See which tests needed a retry, which disappeared, and which still pass but take longer.

[**Try the guided demo**](https://libi-dev.github.io/suitegrid/demo.html) · [Open the viewer](https://libi-dev.github.io/suitegrid/) · [Download one offline HTML file](https://github.com/libi-dev/suitegrid/releases/latest/download/SuiteGrid.html)

[![Checks](https://github.com/libi-dev/suitegrid/actions/workflows/checks.yml/badge.svg)](https://github.com/libi-dev/suitegrid/actions/workflows/checks.yml) [![Listed in Awesome Testing](https://img.shields.io/badge/Listed%20in-Awesome%20Testing-6351d6)](https://github.com/awelist/awesome-testing#test-automation) [![Featured on DevShelf](https://img.shields.io/badge/Featured%20on-DevShelf-blueviolet?style=flat-square&logo=googlechrome&logoColor=white)](https://devshelf.ritualdev.in/) · [MIT license](LICENSE) · [Releases](https://github.com/libi-dev/suitegrid/releases) · [How results are calculated](docs/guide.md)

[![Three views of the same eight JUnit runs showing retry markers, missing tests and a slow pass with the underlying XML](docs/demo.gif)](https://libi-dev.github.io/suitegrid/demo.html)

## What's new in v0.2.0

[Try the unknown result example](https://libi-dev.github.io/suitegrid/#unknown). In the first report, `checkout` has an unfamiliar `<inconclusive/>` marker. In the second, it fails. SuiteGrid shows **Unknown → Failed** and counts zero new failures because there was no confirmed pass. Click **Review unknown results** to see affected tests across all runs.

[Compatibility tests and sample reports](docs/compatibility.md) cover pytest, Maven Surefire, Gradle, Jest with jest-junit, and Playwright. JSON consumers should check the [`suitegrid-2` changes](docs/compatibility.md#json-export).

## What changed since the last build?

The [interactive walkthrough](https://libi-dev.github.io/suitegrid/demo.html) starts with eight synthetic reports and 24 test IDs. Click a row to see its XML in the last two runs. The newest run is on the right.

| In the latest run | What the reports show | Where to look next |
| --- | --- | --- |
| **2 passed on retry** | `loadsNextPage` and `refreshesToken` both have a `flakyFailure` tag. | Inspect the first attempt before trusting the final pass. |
| **2 went missing** | `exportsReceipt` and `keepsFilters` were in R7 and are absent from R8. | Check filters, renamed tests and shard coverage. A skipped test still has a record. |
| **1 took 3× as long** | `checksBalance` went from a median of 1.82 s to 5.46 s. | Compare the test environment and recent code changes. |

Choose **Open full app** to explore all 24 IDs. Try the **Duplicate IDs** filter to see why two records for `updatesAvatar` need a closer look.

## Compare your own reports

1. [Open SuiteGrid](https://libi-dev.github.io/suitegrid/) or save [SuiteGrid.html](https://github.com/libi-dev/suitegrid/releases/latest/download/SuiteGrid.html) and open it in your browser. No server, account or CI configuration is needed.
2. Drop in **one complete JUnit XML file per run**. Compare the same suite across builds. Separate shards of one build can make tests appear to disappear.
3. Check **Run order**. Filenames sort numerically, so `run-2.xml` comes before `run-10.xml`. Move the newest report to the right.
4. Select a count to filter the grid, search by test or class, and click a row to inspect its history. **Export JSON** saves the full comparison, including filtered-out rows.

To reproduce the demo with the file picker, [download the eight sample reports](https://github.com/libi-dev/suitegrid/releases/latest/download/SuiteGrid-examples.zip), extract the ZIP and select all eight XML files together.

[View the full matrix](docs/preview.png) · [Browse the sample XML](examples) · [Read the guide](docs/guide.md)

## Why a passing test can hide a retry

Compare [run 487](examples/run-487.xml) with [run 488](examples/run-488.xml). This test finished successfully in both runs. Only the second records a failed attempt.

```xml
<!-- run-487.xml -->
<testcase classname="CatalogTest" name="loadsNextPage" time="0.97"/>

<!-- run-488.xml -->
<testcase classname="CatalogTest" name="loadsNextPage" time="0.88">
  <flakyFailure/>
</testcase>
```

SuiteGrid checks for explicit retry markers. A failure yesterday followed by a pass today could simply mean someone fixed the test. Duplicate IDs within a run are marked ambiguous.

The **Slow passes** filter uses at least three prior clean timings. A pass must take at least twice the previous median and at least 0.5 seconds longer to qualify.

## Privacy and limits

- The viewer reads files in your browser. For sensitive reports, use the standalone HTML file offline.
- JSON exports include filenames, test names, groups, timings and outcomes. They omit logs, failure messages and stack traces. Review identifiers before sharing.
- Load up to **30 UTF-8 XML files, 20 MiB total, and 50,000 test cases**. JUnit producers vary. Unexpected direct result tags are flagged as **Unknown** when there is no terminal failure, error or skip. See the [supported markers and matching rules](docs/guide.md).

## Build and contribute

Open `index.html` directly from the source checkout. To test and build a standalone copy, use Node.js 20+ and Python 3.10+.

```sh
node --test tests/history.test.cjs
python build.py SuiteGrid.html
```

Does your runner represent retries differently? [Open an issue](https://github.com/libi-dev/suitegrid/issues/new?template=report-format.md) with a tiny synthetic example and the expected outcome. Please leave real CI artifacts and private logs out of issues.

[Browser tests and development guide](docs/guide.md#development) · [MIT license](LICENSE)
