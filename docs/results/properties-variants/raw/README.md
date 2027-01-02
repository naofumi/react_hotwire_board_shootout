# Properties variants scorecard raw reports

These files are the verbatim stdout/stderr transcripts from two properties scorecard matrices on host `grok-bot-vm-414746930`.

| Folder | Commit | Role |
| --- | --- | --- |
| `before-5939974/` | `5939974b05f84f8bcf2d21fee9aa4d01f8136152` | Full matrix after PR 60 / before PR 61 (2027-01-02 08:48:55–09:37:34 JST). Latency and frames files here are the untouched originals. |
| `before-5939974/rerun-static-5939974/` | same | Bundle, state-lines, and suite re-run at 5939974 (2027-01-02 10:30:12–10:31:16 JST) after the provenance incident below. Use these for before static numbers. |
| `before-5939974/overwritten-by-549ac30/` | polluted with `549ac30` output | Files overwritten when the after run briefly pointed at this folder. See README inside. |
| `after-549ac30/` | `549ac30e1bdb9f9197bf1006ef54bb0563ca45b1` | Full matrix after scoped Stimulus (2027-01-02 09:44:56–10:28:55 JST). |

## Provenance incident

When the after run started, its queue briefly pointed at the before results folder and overwrote the before bundle, state-lines, and suite files with `549ac30` output, and appended rows to `before-5939974/run-log.tsv` (rows starting after `09:37:34` belong to that aborted start). The polluted outputs are kept under `before-5939974/overwritten-by-549ac30/`. Before static numbers used in `docs/results-properties-variants.md` come from `before-5939974/rerun-static-5939974/`. Before latency and frames files were not overwritten.

## What is not here

Large `.json` Chrome traces (and any `.cpuprofile` files) were left out of this tree. Only the scorecard text transcripts, run logs, queue/run scripts, and machine facts are committed.

Source tarball: `/cursor/stores/bot/props-variants-raw.tgz` sha256 `00f188b523f92b69abc80851afe8ff9e6ef74a51cc7fa54da4602703b0eaa4f0`.
