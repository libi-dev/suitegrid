# SuiteGrid guide

[Back to the README](../README.md) · [Live walkthrough](https://libi-dev.github.io/suitegrid/demo.html) · [Open the viewer](https://libi-dev.github.io/suitegrid/)

## How to interpret a result

| Signal | Rule |
| --- | --- |
| Unknown | An unrecognized marker prevents a confident pass. Select **Review unknown results** to check its run and marker. |
| New failure | The latest failure or error directly follows a pass, including a pass on retry. |
| Passed on retry | A `flakyFailure` or `flakyError` is present without a terminal failure, error or skip. |
| Missing | The ID appeared in an earlier file and is absent from the latest file. |
| Duplicate ID | Multiple cases share an ID in the same run. Their status is ambiguous. |
| Slow pass | A clean pass took at least twice the median of three or more earlier clean passes and at least 0.5 seconds longer. |

The retry tags follow [Maven Surefire’s XML conventions](https://maven.apache.org/surefire/maven-surefire-plugin/examples/rerun-failing-tests.html). A `rerunFailure` or `rerunError` counts as a failed outcome. A failure one day and a pass the next can also reflect a fix. SuiteGrid makes no claim about the cause.

A test ID pairs its name with the class name. When class is missing, the file attribute or nested suite path stands in for it. Filters refer to the latest run, except **Duplicate IDs** and **Unknown in any run**, which cover the full history.

## Input and privacy

- Use 1–30 XML files, up to 20 MiB total and 50,000 test cases. Each case needs a name. Nested suites and namespaces are supported. DTDs and entity declarations are rejected.
- Use comparable runs. Different shards, filters, renamed tests and changes in class naming can produce missing IDs. File order is independent of commit history.
- Test durations are in seconds. See [marker rules, tested producers and export changes](compatibility.md). Missing times stay out of timing comparisons.
- The browser reads these reports locally. Exported JSON includes **all** test names, group names, filenames, durations and normalized result states, even with a filter active. It omits failure messages, stack traces and captured output. Review identifiers before sharing.

## Development

`src/junit.js` parses XML with the browser DOM. `src/history.js` groups test identities and computes trends. `src/app.js` renders the matrix and the selected history.

Use Node.js 20+ for the comparison tests and Python 3.10+ to create the standalone file. The optional browser check uses Playwright and an installed Chrome browser.

```sh
node --test tests/history.test.cjs
python build.py docs/index.html
python build.py --demo docs/demo.html
python -m pip install -r tests/requirements.txt
python tests/browser.py docs/index.html
```

Include a minimal synthetic report when proposing support for an additional test runner. Please strip out real logs and internal project names.

## Repository assets

GitHub Pages serves the standalone viewer in `docs/index.html` and the walkthrough in `docs/demo.html`. Edit `examples/walkthrough.html` and rebuild to change the tour. The README animation shows its three steps. The browser test compares the embedded example with the eight XML fixtures, checks the JSON export and exercises the walkthrough with networking disabled.

## License

[MIT](../LICENSE)
