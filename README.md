# SuiteGrid

**See which passing tests needed a retry, which tests disappeared and which failures are new.** Drop JUnit XML reports into one offline browser tab and compare runs side by side.

![An eight-run test history showing two passes on retry and two missing tests](docs/preview.png)

## Try it in a minute

Open [index.html](index.html) from the extracted source folder or double-click the portable `SuiteGrid.html`. The eight sample reports are built in.

1. Click **Passed on retry**. Two tests passed in the latest run after a recorded retry.
2. Select `refreshesToken` to inspect the previous seven outcomes.
3. Choose **Missing in latest**. The two tests that vanished are listed separately from the explicitly skipped test.
4. Drop your own reports. Supply one complete UTF-8 JUnit XML file per run, with equivalent test coverage across files.

The app sorts filenames in numeric order, so `run-2.xml` precedes `run-10.xml`. Use **Run order** to move files or reverse them. The rightmost column is the latest. Opening new files replaces the current history.

## How to interpret a result

| Signal | Rule |
| --- | --- |
| New failure | The latest failure or error directly follows a pass, including a pass on retry. |
| Passed on retry | A `flakyFailure` or `flakyError` is present without a terminal failure, error or skip. |
| Missing | The ID appeared in an earlier file and is absent from the latest file. |
| Duplicate ID | Multiple cases share an ID in the same run. Their status is ambiguous. |
| Slow pass | A clean pass took at least twice the median of three or more earlier clean passes and at least 0.5 seconds longer. |

The retry tags follow [Maven Surefire’s XML conventions](https://maven.apache.org/surefire/maven-surefire-plugin/examples/rerun-failing-tests.html). A `rerunFailure` or `rerunError` counts as a failed outcome. A failure one day and a pass the next can also reflect a fix. SuiteGrid makes no claim about the cause.

A test ID pairs its name with the class name. When class is missing, the file attribute or nested suite path stands in for it. Filters refer to the latest run, except **Duplicate IDs**, which covers the full history.

## Input and privacy

- Use 1–30 XML files, up to 20 MiB total and 50,000 test cases. Each case needs a name. Nested suites and namespaces are supported. DTDs and entity declarations are rejected.
- Use comparable runs. Different shards, filters, renamed tests and changes in class naming can produce missing IDs. File order is independent of commit history.
- Test durations are in seconds. Unrecognized result tags may be displayed as a pass. Missing times stay out of timing comparisons.
- The browser reads these reports locally. Exported JSON includes **all** test names, group names, filenames, durations and result markers, even with a filter active. It omits failure messages, stack traces and captured output. Review identifiers before sharing.

## Development

`src/junit.js` parses XML with the browser DOM. `src/history.js` groups test identities and computes trends. `src/app.js` renders the matrix and the selected history.

Use Node.js 20+ for the comparison tests and Python 3.10+ to create the standalone file. The optional browser check uses Playwright and an installed Chrome browser.

```sh
node --test tests/history.test.cjs
python build.py SuiteGrid.html
python -m pip install playwright
python tests/browser.py SuiteGrid.html
```

Include a minimal synthetic report when proposing support for an additional test runner. Please strip out real logs and internal project names.

## License

[MIT](LICENSE)
