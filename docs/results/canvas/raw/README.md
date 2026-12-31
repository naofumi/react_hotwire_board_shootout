# Canvas scorecard raw reports

These files are the verbatim stdout/stderr transcripts from Naofumi's canvas scorecard run on host `grok-bot-vm-414746930`, commit `0851652ae68a4c24cbcc7417195bc83c21e93ca0`, 2026-12-31 23:37–23:59 JST. See `run-log.md` and `machine.txt`.

The `canvas-frames-*.txt` files here keep every summary line (median, p95, max, slow count, sample count, runs completed) but omit the per-sample `frame sample N:` lines so the paste into the results PR would fit. The full per-sample frame files (sha256 listed in `run-log.md` where available) are archived off-repo by the experimenter. This run-log does not list those sha256 digests.

Everything else in this directory is complete, including every latency per-run sample.
