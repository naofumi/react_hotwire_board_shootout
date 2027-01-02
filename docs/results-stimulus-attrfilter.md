# Stimulus attributeFilter experiment

This file records one Stimulus framework experiment on the pre-scoping properties build. It is outside both apps' code. It says nothing about the scoped build `549ac30`. Interpretation beyond the calls belongs in a write-up.

## What was measured

- **Stock Stimulus 3.2.2** shipped by **stimulus-rails 1.3.4**, served from the gem asset path (no `vendor/javascript/stimulus.min.js`).
- **Patched Stimulus:** the same library with one line added in `AttributeObserver` so its `ElementObserver` observes with `attributeFilter: [attributeName]`. Served from a throwaway worktree copy of `vendor/javascript/stimulus.min.js`. Nothing from that worktree was committed to the app.
- **Baseline commit:** `5939974b05f84f8bcf2d21fee9aa4d01f8136152` (after PR 60, before scoped Stimulus PR 61). Stimulus starts on the document.
- **Design:** stock and patched alternated in ABAB blocks; React ran as a control in the same blocks; `runs=20` per command; 2 reps per condition.

## Runs

| Fact | Value |
| --- | --- |
| Commit | `5939974b05f84f8bcf2d21fee9aa4d01f8136152` |
| Host | `grok-bot-vm-414746930` |
| Window (JST) | 2027-01-02 18:16:54–19:26:07 (see `docs/results/stimulus-attrfilter/run-log.tsv` / `served-proofs.txt`) |
| Apps | react / hotwire / hotwire-actions |
| Matrix | suites + select-all cpu1/cpu4 + field-edit shapes=500 + drag-fanout shapes=500 cpu4 + frames shapes=500 cpu4 mounted/unmounted; 2 reps; stock/patched ABAB |
| Source tarball sha256 | `070f027d7f1b8a9c6c6f3104b6c557f208a2c0daf4dbdc713ca36661169e6c9b` |

Raw scorecards are under `docs/results/stimulus-attrfilter/raw/`. Discarded dirty-worktree attempts are kept under `docs/results/stimulus-attrfilter/raw/invalid-dirty/` and are unused. Supporting provenance (patch, diagnostics, `machine.txt`, `tabulate.py`, run scripts) sits beside `raw/`.

## Machine

| Fact | Value |
| --- | --- |
| Host | grok-bot-vm-414746930 |
| OS | Debian GNU/Linux 13 (trixie) |
| Kernel | Linux 6.12.115+ x86_64 |
| CPU model | Intel(R) Xeon(R) Processor |
| CPUs | 8 |
| Memory | 15Gi |
| Virtualization | container-other (from `machine.txt`) |
| Browser | Google Chrome for Testing / Chromium 159.0.8154.6 |
| Playwright | Version 1.65.2 |
| Node | v22.24.0 |
| Ruby | 3.3.14 |

Scorecard commands print `browser: chromium 159.0.8154.6`. See `docs/results/stimulus-attrfilter/machine.txt`.

## Call rules

**Latency (drag-fanout, select-all, field-edit).** Same post-hoc spread rule as [`docs/results-properties-variants.md`](results-properties-variants.md): an interval is within noise when the absolute difference of the two medians is smaller than the wider sample range. A sample range is the largest printed sample minus the smallest printed sample for that side. Otherwise the lower median wins. Sample-overlap lines under each latency cell show separation in the direction of the median difference: count how many samples from the lower-median (faster) side sit below the higher-median (slower) side's minimum, and how many samples from the slower side sit above the faster side's maximum. When the two medians are equal, the listed order is used only as a tie-break for that wording. Sample-overlap lines do not change the spread-rule call. Pooled medians are the median of the concatenated printed samples from rep1 and rep2 and are labelled computed.

**Frame timing.** Same rule as [`docs/results-properties-variants.md`](results-properties-variants.md): if at least one median is below 16.7 ms, the lower median wins. If both medians sit in 16.7–17.3 ms inclusive (printed values at the clock edge count), compare p95 (lower wins); if the absolute p95 gap is under 1 ms and the absolute slow-count gap is under 10, call a tie; otherwise lower p95 wins, then lower slow count, then lower max. This results file does not print sample-overlap lines for frames.

**React control.** React does not use Stimulus. React movement between stock-blocks and patched-blocks is the same-machine noise reference for Hotwire stock→patched claims.

## The patch

Unminified form (`docs/results/stimulus-attrfilter/attribute-filter.patch`). The served asset was the minified twin (`attribute-filter.min.patch`).

```diff
--- orig/stimulus.js	2027-01-02 18:14:29.183079776 +0900
+++ patched/stimulus.js	2027-01-02 18:14:29.199078976 +0900
@@ -568,6 +568,7 @@
         this.attributeName = attributeName;
         this.delegate = delegate;
         this.elementObserver = new ElementObserver(element, this);
+        this.elementObserver.mutationObserverInit.attributeFilter = [attributeName];
     }
     get element() {
         return this.elementObserver.element;
```

## Serving verification

Each scorecard transcript records the Stimulus asset fetched from the scorecard server during the run (`# served stimulus during run:`).

| condition | served url digest | sha256 | `attributeFilter` count in served JS |
| --- | --- | --- | --- |
| stock | `/assets/stimulus.min-4b1e420e.js` | `65673dff8b9041eb1d415c9648f261b64e59031f8dab3fb9ed60b820a10058eb` | 0 |
| patched | `/assets/stimulus.min-9bc97667.js` | `c40af13a09dd44b59f60b0c44de755ecf68b92fbad9613dc2c934ed78f9ffdd6` | 1 |

Checked against every measured scorecard under `raw/` (not `invalid-dirty/`): 43 stock lines match `65673dff8b9041eb1d415c9648f261b64e59031f8dab3fb9ed60b820a10058eb` with count 0; 43 patched/react-control-patched lines match `c40af13a09dd44b59f60b0c44de755ecf68b92fbad9613dc2c934ed78f9ffdd6` with count 1. Diagnostic fetches in `docs/results/stimulus-attrfilter/diagnostics/served-*.txt` and the saved served JS bytes (`sha256sum` of `diagnostics/served-stock-hotwire_properties_2.js` / `served-patched-hotwire_properties_2.js`) match the same digests. Propshaft rewrites only the `sourceMappingURL` line versus the on-disk gem / vendor file.

## Suites

Commit `5939974b05f84f8bcf2d21fee9aa4d01f8136152`. Machine `host=grok-bot-vm-414746930 uname=Linux 6.12.115+ x86_64`.

Pass rule printed by every command: `pass when every assertion attempt status is passed, otherwise fail`.

| suite command | stock | patched |
| --- | --- | --- |
| properties `bin/scorecard properties-suite` | react 14/14; hotwire 14/14; hotwire-actions 14/14 | react 14/14; hotwire 14/14; hotwire-actions 14/14 |
| board `bin/scorecard suite` | react 12/12; hotwire 12/12 | react 12/12; hotwire 12/12 |
| canvas `bin/scorecard canvas-suite` | react 17/17; hotwire 17/17 | react 17/17; hotwire 17/17 |

Properties 14/14 on all three apps, stock and patched. Board 12/12 and canvas 17/17 on react and hotwire, stock and patched. hotwire-actions has no board or canvas project.

## Select-all cpu1

Commands `bin/scorecard properties-latency --app=react|hotwire|hotwire-actions --interval=select-all --cpu=1 --runs=20`, apps interleaved in ABAB stock/patched blocks with React as control.

Commit `5939974b05f84f8bcf2d21fee9aa4d01f8136152`. Machine `host=grok-bot-vm-414746930 uname=Linux 6.12.115+ x86_64`. Every command printed `select-all failures: 0` and `runs: 20`.

| app | condition | rep | printed median ms | printed p95 ms | samples | min | max |
| --- | --- | --- | --- | --- | --- | --- | --- |
| react | stock | 1 | 4.800048828125 | 8.800048828125 | 20 | 4.199951171875 | 14.900146484375 |
| react | stock | 2 | 5.199951171875 | 11.89990234375 | 20 | 4.39990234375 | 16.0 |
| react | patched | 1 | 7.25 | 16.300048828125 | 20 | 4.39990234375 | 16.5 |
| react | patched | 2 | 6.5999755859375 | 16.5 | 20 | 4.300048828125 | 17.5 |
| hotwire | stock | 1 | 14.4000244140625 | 17.2001953125 | 20 | 7.89990234375 | 17.300048828125 |
| hotwire | stock | 2 | 12.699951171875 | 16.10009765625 | 20 | 7.900146484375 | 16.5 |
| hotwire | patched | 1 | 14.25 | 17.300048828125 | 20 | 4.10009765625 | 17.5 |
| hotwire | patched | 2 | 12.1500244140625 | 17.5 | 20 | 4.2001953125 | 17.5 |
| hotwire-actions | stock | 1 | 14.2498779296875 | 16.699951171875 | 20 | 7.89990234375 | 16.900146484375 |
| hotwire-actions | stock | 2 | 14.2000732421875 | 17.400146484375 | 20 | 8.800048828125 | 17.699951171875 |
| hotwire-actions | patched | 1 | 5.9500732421875 | 16.5 | 20 | 4.300048828125 | 16.800048828125 |
| hotwire-actions | patched | 2 | 14.300048828125 | 17.39990234375 | 20 | 4.39990234375 | 17.599853515625 |

### Pooled medians (computed)

| app | condition | pooled n | computed median ms | printed rep1 median | printed rep2 median |
| --- | --- | --- | --- | --- | --- |
| react | stock | 40 | 5.0999755859375 | 4.800048828125 | 5.199951171875 |
| react | patched | 40 | 7.00000000000 | 7.25 | 6.5999755859375 |
| hotwire | stock | 40 | 14.0999755859375 | 14.4000244140625 | 12.699951171875 |
| hotwire | patched | 40 | 13.0 | 14.25 | 12.1500244140625 |
| hotwire-actions | stock | 40 | 14.2498779296875 | 14.2498779296875 | 14.2000732421875 |
| hotwire-actions | patched | 40 | 13.2999267578125 | 5.9500732421875 | 14.300048828125 |

### Calls

**(a) Hotwire stock vs patched (spread rule + sample overlap).**

- hotwire rep1: stock printed median 14.4000244140625, patched printed median 14.25000000000; gap 0.1500244140625; wider range 13.39990234375; within noise. Sample overlap (toward lower median): patched below stock min 7.89990234375 = 6/20; stock above patched max 17.5 = 0/20.
- hotwire rep2: stock printed median 12.699951171875, patched printed median 12.1500244140625; gap 0.5499267578125; wider range 13.2998046875; within noise. Sample overlap (toward lower median): patched below stock min 7.900146484375 = 7/20; stock above patched max 17.5 = 0/20.
- hotwire pooled: stock computed median 14.0999755859375, patched computed median 13.0; gap 1.0999755859375; wider range 13.39990234375; within noise. Sample overlap (toward lower median): patched below stock min 7.89990234375 = 13/40; stock above patched max 17.5 = 0/40.
- hotwire-actions rep1: stock printed median 14.2498779296875, patched printed median 5.9500732421875; gap 8.2998046875000; wider range 12.500000000000; within noise. Sample overlap (toward lower median): patched below stock min 7.89990234375 = 11/20; stock above patched max 16.800048828125 = 1/20.
- hotwire-actions rep2: stock printed median 14.2000732421875, patched printed median 14.300048828125; gap 0.0999755859375; wider range 13.199951171875; within noise. Sample overlap (toward lower median): stock below patched min 4.39990234375 = 0/20; patched above stock max 17.699951171875 = 0/20.
- hotwire-actions pooled: stock computed median 14.2498779296875, patched computed median 13.2999267578125; gap 0.9499511718750; wider range 13.299804687500; within noise. Sample overlap (toward lower median): patched below stock min 7.89990234375 = 16/40; stock above patched max 17.599853515625 = 1/40.

**(b) React control vs each Hotwire condition (same block).**

- react vs hotwire stock [rep1]: react printed median 4.800048828125, hotwire printed median 14.4000244140625; gap 9.5999755859375; wider 10.700195312500; within noise. Sample overlap (toward lower median): react below hotwire-stock min = 18/20; hotwire-stock above react max = 8/20.
- react vs hotwire-actions stock [rep1]: react printed median 4.800048828125, hotwire-actions printed median 14.2498779296875; gap 9.4498291015625; wider 10.700195312500; within noise. Sample overlap (toward lower median): react below hotwire-actions-stock min = 18/20; hotwire-actions-stock above react max = 6/20.
- react vs hotwire patched [rep1]: react printed median 7.25000000000, hotwire printed median 14.25000000000; gap 7.00000000000; wider 13.39990234375; within noise. Sample overlap (toward lower median): react below hotwire-patched min = 0/20; hotwire-patched above react max = 4/20.
- react vs hotwire-actions patched [rep1]: react printed median 7.25000000000, hotwire-actions printed median 5.9500732421875; gap 1.2999267578125; wider 12.500000000000; within noise. Sample overlap (toward lower median): hotwire-actions-patched below react min = 1/20; react above hotwire-actions-patched max = 0/20.
- react vs hotwire stock [rep2]: react printed median 5.199951171875, hotwire printed median 12.699951171875; gap 7.500000000000; wider 11.60009765625; within noise. Sample overlap (toward lower median): react below hotwire-stock min = 17/20; hotwire-stock above react max = 2/20.
- react vs hotwire-actions stock [rep2]: react printed median 5.199951171875, hotwire-actions printed median 14.2000732421875; gap 9.0001220703125; wider 11.60009765625; within noise. Sample overlap (toward lower median): react below hotwire-actions-stock min = 18/20; hotwire-actions-stock above react max = 7/20.
- react vs hotwire patched [rep2]: react printed median 6.5999755859375, hotwire printed median 12.1500244140625; gap 5.5500488281250; wider 13.2998046875; within noise. Sample overlap (toward lower median): react below hotwire-patched min = 0/20; hotwire-patched above react max = 0/20.
- react vs hotwire-actions patched [rep2]: react printed median 6.5999755859375, hotwire-actions printed median 14.300048828125; gap 7.7000732421875; wider 13.199951171875; within noise. Sample overlap (toward lower median): react below hotwire-actions-patched min = 1/20; hotwire-actions-patched above react max = 1/20.
- react vs hotwire stock [pooled]: react computed median 5.0999755859375, hotwire computed median 14.0999755859375; gap 9.0000000000000; wider 11.800048828125; within noise. Sample overlap (toward lower median): react below hotwire-stock min = 35/40; hotwire-stock above react max = 9/40.
- react vs hotwire-actions stock [pooled]: react computed median 5.0999755859375, hotwire-actions computed median 14.2498779296875; gap 9.1499023437500; wider 11.800048828125; within noise. Sample overlap (toward lower median): react below hotwire-actions-stock min = 35/40; hotwire-actions-stock above react max = 10/40.
- react vs hotwire patched [pooled]: react computed median 7.00000000000, hotwire computed median 13.0; gap 6.00000000000; wider 13.39990234375; within noise. Sample overlap (toward lower median): react below hotwire-patched min = 0/40; hotwire-patched above react max = 0/40.
- react vs hotwire-actions patched [pooled]: react computed median 7.00000000000, hotwire-actions computed median 13.2999267578125; gap 6.2999267578125; wider 13.299804687500; within noise. Sample overlap (toward lower median): react below hotwire-actions-patched min = 0/40; hotwire-actions-patched above react max = 1/40.

**(c) React control: stock-block runs vs patched-block runs (noise reference).**

- react rep1: stock-block printed median 4.800048828125 vs patched-block printed median 7.25000000000; gap 2.449951171875; wider 12.10009765625; within noise. Sample overlap (toward lower median): react-in-stock-blocks below react-in-patched-blocks min = 2/20; react-in-patched-blocks above react-in-stock-blocks max = 3/20.
- react rep2: stock-block printed median 5.199951171875 vs patched-block printed median 6.5999755859375; gap 1.4000244140625; wider 13.199951171875; within noise. Sample overlap (toward lower median): react-in-stock-blocks below react-in-patched-blocks min = 0/20; react-in-patched-blocks above react-in-stock-blocks max = 4/20.
- react pooled: stock-block computed median 5.0999755859375 vs patched-block computed median 7.00000000000; gap 1.9000244140625; wider 13.199951171875; within noise. Sample overlap (toward lower median): react-in-stock-blocks below react-in-patched-blocks min = 1/40; react-in-patched-blocks above react-in-stock-blocks max = 6/40.

## Select-all cpu4

Commands `bin/scorecard properties-latency --app=react|hotwire|hotwire-actions --interval=select-all --cpu=4 --runs=20`, apps interleaved in ABAB stock/patched blocks with React as control.

Commit `5939974b05f84f8bcf2d21fee9aa4d01f8136152`. Machine `host=grok-bot-vm-414746930 uname=Linux 6.12.115+ x86_64`. Every command printed `select-all failures: 0` and `runs: 20`.

| app | condition | rep | printed median ms | printed p95 ms | samples | min | max |
| --- | --- | --- | --- | --- | --- | --- | --- |
| react | stock | 1 | 20.3499755859375 | 31.199951171875 | 20 | 18.10009765625 | 31.2998046875 |
| react | stock | 2 | 22.150146484375 | 29.89990234375 | 20 | 18.89990234375 | 32.199951171875 |
| react | patched | 1 | 19.2999267578125 | 24.400146484375 | 20 | 17.800048828125 | 28.39990234375 |
| react | patched | 2 | 20.75 | 37.800048828125 | 20 | 18.400146484375 | 41.800048828125 |
| hotwire | stock | 1 | 39.300048828125 | 53.199951171875 | 20 | 32.800048828125 | 66.099853515625 |
| hotwire | stock | 2 | 39.10009765625 | 67.300048828125 | 20 | 32.400146484375 | 70.7001953125 |
| hotwire | patched | 1 | 20.6500244140625 | 29.7001953125 | 20 | 17.89990234375 | 32.5 |
| hotwire | patched | 2 | 21.89990234375 | 36.7001953125 | 20 | 18.7998046875 | 42.0 |
| hotwire-actions | stock | 1 | 40.85009765625 | 47.300048828125 | 20 | 34.300048828125 | 66.199951171875 |
| hotwire-actions | stock | 2 | 43.0 | 65.099853515625 | 20 | 37.0 | 70.599853515625 |
| hotwire-actions | patched | 1 | 21.6500244140625 | 30.39990234375 | 20 | 18.7998046875 | 39.0 |
| hotwire-actions | patched | 2 | 21.3499755859375 | 33.699951171875 | 20 | 19.2001953125 | 34.699951171875 |

### Pooled medians (computed)

| app | condition | pooled n | computed median ms | printed rep1 median | printed rep2 median |
| --- | --- | --- | --- | --- | --- |
| react | stock | 40 | 21.4500732421875 | 20.3499755859375 | 22.150146484375 |
| react | patched | 40 | 20.4000244140625 | 19.2999267578125 | 20.75 |
| hotwire | stock | 40 | 39.100097656250 | 39.300048828125 | 39.10009765625 |
| hotwire | patched | 40 | 21.300048828125 | 20.6500244140625 | 21.89990234375 |
| hotwire-actions | stock | 40 | 42.5499267578125 | 40.85009765625 | 43.0 |
| hotwire-actions | patched | 40 | 21.4500732421875 | 21.6500244140625 | 21.3499755859375 |

### Calls

**(a) Hotwire stock vs patched (spread rule + sample overlap).**

- hotwire rep1: stock printed median 39.300048828125, patched printed median 20.6500244140625; gap 18.6500244140625; wider range 33.299804687500; within noise. Sample overlap (toward lower median): patched below stock min 32.800048828125 = 20/20; stock above patched max 32.5 = 20/20.
- hotwire rep2: stock printed median 39.100097656250, patched printed median 21.89990234375; gap 17.200195312500; wider range 38.300048828125; within noise. Sample overlap (toward lower median): patched below stock min 32.400146484375 = 18/20; stock above patched max 42.0 = 7/20.
- hotwire pooled: stock computed median 39.100097656250, patched computed median 21.300048828125; gap 17.800048828125; wider range 38.300048828125; within noise. Sample overlap (toward lower median): patched below stock min 32.400146484375 = 37/40; stock above patched max 42.0 = 16/40.
- hotwire-actions rep1: stock printed median 40.850097656250, patched printed median 21.6500244140625; gap 19.2000732421875; wider range 31.899902343750; within noise. Sample overlap (toward lower median): patched below stock min 34.300048828125 = 19/20; stock above patched max 39.0 = 11/20.
- hotwire-actions rep2: stock printed median 43.0000000000, patched printed median 21.3499755859375; gap 21.6500244140625; wider range 33.599853515625; within noise. Sample overlap (toward lower median): patched below stock min 37.0 = 20/20; stock above patched max 34.699951171875 = 20/20.
- hotwire-actions pooled: stock computed median 42.5499267578125, patched computed median 21.4500732421875; gap 21.0998535156250; wider range 36.299804687500; within noise. Sample overlap (toward lower median): patched below stock min 34.300048828125 = 38/40; stock above patched max 39.0 = 28/40.

**(b) React control vs each Hotwire condition (same block).**

- react vs hotwire stock [rep1]: react printed median 20.3499755859375, hotwire printed median 39.300048828125; gap 18.9500732421875; wider 33.299804687500; within noise. Sample overlap (toward lower median): react below hotwire-stock min = 20/20; hotwire-stock above react max = 20/20.
- react vs hotwire-actions stock [rep1]: react printed median 20.3499755859375, hotwire-actions printed median 40.850097656250; gap 20.5001220703125; wider 31.899902343750; within noise. Sample overlap (toward lower median): react below hotwire-actions-stock min = 20/20; hotwire-actions-stock above react max = 20/20.
- react vs hotwire patched [rep1]: react printed median 19.2999267578125, hotwire printed median 20.6500244140625; gap 1.3500976562500; wider 14.60009765625; within noise. Sample overlap (toward lower median): react below hotwire-patched min = 1/20; hotwire-patched above react max = 2/20.
- react vs hotwire-actions patched [rep1]: react printed median 19.2999267578125, hotwire-actions printed median 21.6500244140625; gap 2.3500976562500; wider 20.2001953125; within noise. Sample overlap (toward lower median): react below hotwire-actions-patched min = 8/20; hotwire-actions-patched above react max = 4/20.
- react vs hotwire stock [rep2]: react printed median 22.150146484375, hotwire printed median 39.100097656250; gap 16.949951171875; wider 38.300048828125; within noise. Sample overlap (toward lower median): react below hotwire-stock min = 20/20; hotwire-stock above react max = 20/20.
- react vs hotwire-actions stock [rep2]: react printed median 22.150146484375, hotwire-actions printed median 43.0000000000; gap 20.849853515625; wider 33.599853515625; within noise. Sample overlap (toward lower median): react below hotwire-actions-stock min = 20/20; hotwire-actions-stock above react max = 20/20.
- react vs hotwire patched [rep2]: react printed median 20.750000000000, hotwire printed median 21.89990234375; gap 1.149902343750; wider 23.399902343750; within noise. Sample overlap (toward lower median): react below hotwire-patched min = 1/20; hotwire-patched above react max = 1/20.
- react vs hotwire-actions patched [rep2]: react printed median 20.750000000000, hotwire-actions printed median 21.3499755859375; gap 0.5999755859375; wider 23.399902343750; within noise. Sample overlap (toward lower median): react below hotwire-actions-patched min = 1/20; hotwire-actions-patched above react max = 0/20.
- react vs hotwire stock [pooled]: react computed median 21.4500732421875, hotwire computed median 39.100097656250; gap 17.6500244140625; wider 38.300048828125; within noise. Sample overlap (toward lower median): react below hotwire-stock min = 40/40; hotwire-stock above react max = 40/40.
- react vs hotwire-actions stock [pooled]: react computed median 21.4500732421875, hotwire-actions computed median 42.5499267578125; gap 21.0998535156250; wider 36.299804687500; within noise. Sample overlap (toward lower median): react below hotwire-actions-stock min = 40/40; hotwire-actions-stock above react max = 40/40.
- react vs hotwire patched [pooled]: react computed median 20.4000244140625, hotwire computed median 21.300048828125; gap 0.9000244140625; wider 24.10009765625; within noise. Sample overlap (toward lower median): react below hotwire-patched min = 1/40; hotwire-patched above react max = 1/40.
- react vs hotwire-actions patched [pooled]: react computed median 20.4000244140625, hotwire-actions computed median 21.4500732421875; gap 1.0500488281250; wider 24.000000000000; within noise. Sample overlap (toward lower median): react below hotwire-actions-patched min = 9/40; hotwire-actions-patched above react max = 0/40.

**(c) React control: stock-block runs vs patched-block runs (noise reference).**

- react rep1: stock-block printed median 20.3499755859375 vs patched-block printed median 19.2999267578125; gap 1.0500488281250; wider 13.19970703125; within noise. Sample overlap (toward lower median): react-in-patched-blocks below react-in-stock-blocks min = 3/20; react-in-stock-blocks above react-in-patched-blocks max = 2/20.
- react rep2: stock-block printed median 22.150146484375 vs patched-block printed median 20.750000000000; gap 1.400146484375; wider 23.399902343750; within noise. Sample overlap (toward lower median): react-in-patched-blocks below react-in-stock-blocks min = 1/20; react-in-stock-blocks above react-in-patched-blocks max = 0/20.
- react pooled: stock-block computed median 21.4500732421875 vs patched-block computed median 20.4000244140625; gap 1.0500488281250; wider 24.000000000000; within noise. Sample overlap (toward lower median): react-in-patched-blocks below react-in-stock-blocks min = 3/40; react-in-stock-blocks above react-in-patched-blocks max = 0/40.

## Field-edit 500 shapes

Commands `bin/scorecard properties-latency --app=react|hotwire|hotwire-actions --interval=field-edit --shapes=500 --cpu=1 --runs=20`, apps interleaved in ABAB stock/patched blocks with React as control.

Commit `5939974b05f84f8bcf2d21fee9aa4d01f8136152`. Machine `host=grok-bot-vm-414746930 uname=Linux 6.12.115+ x86_64`. Every command printed `field-edit failures: 0` and `runs: 20`.

| app | condition | rep | printed median ms | printed p95 ms | samples | min | max |
| --- | --- | --- | --- | --- | --- | --- | --- |
| react | stock | 1 | 8.199951171875 | 10.5 | 20 | 7.0 | 14.599853515625 |
| react | stock | 2 | 8.0 | 12.099853515625 | 20 | 7.099853515625 | 13.800048828125 |
| react | patched | 1 | 8.35009765625 | 15.5 | 20 | 7.39990234375 | 16.60009765625 |
| react | patched | 2 | 8.7999267578125 | 15.699951171875 | 20 | 7.39990234375 | 16.10009765625 |
| hotwire | stock | 1 | 13.0501708984375 | 18.699951171875 | 20 | 11.800048828125 | 21.0 |
| hotwire | stock | 2 | 14.7001953125 | 20.60009765625 | 20 | 11.5 | 28.300048828125 |
| hotwire | patched | 1 | 8.7498779296875 | 13.599853515625 | 20 | 7.699951171875 | 16.199951171875 |
| hotwire | patched | 2 | 8.949951171875 | 16.0 | 20 | 7.900146484375 | 16.699951171875 |
| hotwire-actions | stock | 1 | 13.3499755859375 | 17.800048828125 | 20 | 11.60009765625 | 21.10009765625 |
| hotwire-actions | stock | 2 | 13.3499755859375 | 18.7001953125 | 20 | 11.199951171875 | 19.60009765625 |
| hotwire-actions | patched | 1 | 8.64990234375 | 9.89990234375 | 20 | 7.800048828125 | 14.199951171875 |
| hotwire-actions | patched | 2 | 9.35009765625 | 14.199951171875 | 20 | 8.10009765625 | 16.39990234375 |

### Pooled medians (computed)

| app | condition | pooled n | computed median ms | printed rep1 median | printed rep2 median |
| --- | --- | --- | --- | --- | --- |
| react | stock | 40 | 8.1500244140625 | 8.199951171875 | 8.0 |
| react | patched | 40 | 8.4000244140625 | 8.35009765625 | 8.7999267578125 |
| hotwire | stock | 40 | 13.750000000000 | 13.0501708984375 | 14.7001953125 |
| hotwire | patched | 40 | 8.8499755859375 | 8.7498779296875 | 8.949951171875 |
| hotwire-actions | stock | 40 | 13.3499755859375 | 13.3499755859375 | 13.3499755859375 |
| hotwire-actions | patched | 40 | 8.9000244140625 | 8.64990234375 | 9.35009765625 |

### Calls

**(a) Hotwire stock vs patched (spread rule + sample overlap).**

- hotwire rep1: stock printed median 13.0501708984375, patched printed median 8.7498779296875; gap 4.3002929687500; wider range 9.199951171875; within noise. Sample overlap (toward lower median): patched below stock min 11.800048828125 = 17/20; stock above patched max 16.199951171875 = 3/20.
- hotwire rep2: stock printed median 14.7001953125, patched printed median 8.949951171875; gap 5.750244140625; wider range 16.800048828125; within noise. Sample overlap (toward lower median): patched below stock min 11.5 = 15/20; stock above patched max 16.699951171875 = 5/20.
- hotwire pooled: stock computed median 13.750000000000, patched computed median 8.8499755859375; gap 4.9000244140625; wider range 16.800048828125; within noise. Sample overlap (toward lower median): patched below stock min 11.5 = 32/40; stock above patched max 16.699951171875 = 7/40.
- hotwire-actions rep1: stock printed median 13.3499755859375, patched printed median 8.649902343750; gap 4.7000732421875; wider range 9.50000000000; within noise. Sample overlap (toward lower median): patched below stock min 11.60009765625 = 19/20; stock above patched max 14.199951171875 = 8/20.
- hotwire-actions rep2: stock printed median 13.3499755859375, patched printed median 9.35009765625; gap 3.9998779296875; wider range 8.400146484375; within noise. Sample overlap (toward lower median): patched below stock min 11.199951171875 = 14/20; stock above patched max 16.39990234375 = 3/20.
- hotwire-actions pooled: stock computed median 13.3499755859375, patched computed median 8.9000244140625; gap 4.4499511718750; wider range 9.900146484375; within noise. Sample overlap (toward lower median): patched below stock min 11.199951171875 = 33/40; stock above patched max 16.39990234375 = 7/40.

**(b) React control vs each Hotwire condition (same block).**

- react vs hotwire stock [rep1]: react printed median 8.199951171875, hotwire printed median 13.0501708984375; gap 4.8502197265625; wider 9.199951171875; within noise. Sample overlap (toward lower median): react below hotwire-stock min = 19/20; hotwire-stock above react max = 6/20.
- react vs hotwire-actions stock [rep1]: react printed median 8.199951171875, hotwire-actions printed median 13.3499755859375; gap 5.1500244140625; wider 9.50000000000; within noise. Sample overlap (toward lower median): react below hotwire-actions-stock min = 19/20; hotwire-actions-stock above react max = 7/20.
- react vs hotwire patched [rep1]: react printed median 8.350097656250, hotwire printed median 8.7498779296875; gap 0.3997802734375; wider 9.20019531250; within noise. Sample overlap (toward lower median): react below hotwire-patched min = 3/20; hotwire-patched above react max = 0/20.
- react vs hotwire-actions patched [rep1]: react printed median 8.350097656250, hotwire-actions printed median 8.649902343750; gap 0.299804687500; wider 9.20019531250; within noise. Sample overlap (toward lower median): react below hotwire-actions-patched min = 4/20; hotwire-actions-patched above react max = 0/20.
- react vs hotwire stock [rep2]: react printed median 8.00000000000, hotwire printed median 14.7001953125; gap 6.70019531250; wider 16.800048828125; within noise. Sample overlap (toward lower median): react below hotwire-stock min = 18/20; hotwire-stock above react max = 13/20.
- react vs hotwire-actions stock [rep2]: react printed median 8.00000000000, hotwire-actions printed median 13.3499755859375; gap 5.3499755859375; wider 8.400146484375; within noise. Sample overlap (toward lower median): react below hotwire-actions-stock min = 18/20; hotwire-actions-stock above react max = 6/20.
- react vs hotwire patched [rep2]: react printed median 8.7999267578125, hotwire printed median 8.949951171875; gap 0.1500244140625; wider 8.799804687500; within noise. Sample overlap (toward lower median): react below hotwire-patched min = 6/20; hotwire-patched above react max = 1/20.
- react vs hotwire-actions patched [rep2]: react printed median 8.7999267578125, hotwire-actions printed median 9.35009765625; gap 0.5501708984375; wider 8.70019531250; within noise. Sample overlap (toward lower median): react below hotwire-actions-patched min = 6/20; hotwire-actions-patched above react max = 1/20.
- react vs hotwire stock [pooled]: react computed median 8.1500244140625, hotwire computed median 13.750000000000; gap 5.5999755859375; wider 16.800048828125; within noise. Sample overlap (toward lower median): react below hotwire-stock min = 37/40; hotwire-stock above react max = 18/40.
- react vs hotwire-actions stock [pooled]: react computed median 8.1500244140625, hotwire-actions computed median 13.3499755859375; gap 5.1999511718750; wider 9.900146484375; within noise. Sample overlap (toward lower median): react below hotwire-actions-stock min = 37/40; hotwire-actions-stock above react max = 13/40.
- react vs hotwire patched [pooled]: react computed median 8.4000244140625, hotwire computed median 8.8499755859375; gap 0.4499511718750; wider 9.20019531250; within noise. Sample overlap (toward lower median): react below hotwire-patched min = 4/40; hotwire-patched above react max = 1/40.
- react vs hotwire-actions patched [pooled]: react computed median 8.4000244140625, hotwire-actions computed median 8.9000244140625; gap 0.5000000000000; wider 9.20019531250; within noise. Sample overlap (toward lower median): react below hotwire-actions-patched min = 9/40; hotwire-actions-patched above react max = 0/40.

**(c) React control: stock-block runs vs patched-block runs (noise reference).**

- react rep1: stock-block printed median 8.199951171875 vs patched-block printed median 8.350097656250; gap 0.150146484375; wider 9.20019531250; within noise. Sample overlap (toward lower median): react-in-stock-blocks below react-in-patched-blocks min = 1/20; react-in-patched-blocks above react-in-stock-blocks max = 3/20.
- react rep2: stock-block printed median 8.00000000000 vs patched-block printed median 8.7999267578125; gap 0.7999267578125; wider 8.70019531250; within noise. Sample overlap (toward lower median): react-in-stock-blocks below react-in-patched-blocks min = 1/20; react-in-patched-blocks above react-in-stock-blocks max = 3/20.
- react pooled: stock-block computed median 8.1500244140625 vs patched-block computed median 8.4000244140625; gap 0.2500000000000; wider 9.20019531250; within noise. Sample overlap (toward lower median): react-in-stock-blocks below react-in-patched-blocks min = 2/40; react-in-patched-blocks above react-in-stock-blocks max = 5/40.

## Drag-fanout 500 shapes cpu4

Commands `bin/scorecard properties-latency --app=react|hotwire|hotwire-actions --interval=drag-fanout --shapes=500 --cpu=4 --runs=20`, apps interleaved in ABAB stock/patched blocks with React as control.

Commit `5939974b05f84f8bcf2d21fee9aa4d01f8136152`. Machine `host=grok-bot-vm-414746930 uname=Linux 6.12.115+ x86_64`. Every command printed `drag-fanout failures: 0` and `runs: 20`.

| app | condition | rep | printed median ms | printed p95 ms | samples | min | max |
| --- | --- | --- | --- | --- | --- | --- | --- |
| react | stock | 1 | 25.199951171875 | 33.0 | 480 | 18.800048828125 | 46.300048828125 |
| react | stock | 2 | 26.5 | 40.699951171875 | 480 | 20.0 | 49.5 |
| react | patched | 1 | 25.699951171875 | 44.800048828125 | 480 | 19.0 | 73.89990234375 |
| react | patched | 2 | 22.800048828125 | 35.300048828125 | 480 | 13.900146484375 | 46.800048828125 |
| hotwire | stock | 1 | 27.2000732421875 | 40.400146484375 | 480 | 19.2001953125 | 52.0 |
| hotwire | stock | 2 | 26.75 | 39.900146484375 | 480 | 19.10009765625 | 74.0 |
| hotwire | patched | 1 | 24.10009765625 | 32.300048828125 | 480 | 18.10009765625 | 45.199951171875 |
| hotwire | patched | 2 | 24.5 | 41.300048828125 | 480 | 12.7001953125 | 58.0 |
| hotwire-actions | stock | 1 | 26.400146484375 | 36.60009765625 | 481 | 14.10009765625 | 46.900146484375 |
| hotwire-actions | stock | 2 | 26.7000732421875 | 35.300048828125 | 480 | 18.60009765625 | 55.60009765625 |
| hotwire-actions | patched | 1 | 24.800048828125 | 31.300048828125 | 480 | 18.800048828125 | 43.599853515625 |
| hotwire-actions | patched | 2 | 25.800048828125 | 39.300048828125 | 481 | 10.699951171875 | 48.099853515625 |

### Pooled medians (computed)

| app | condition | pooled n | computed median ms | printed rep1 median | printed rep2 median |
| --- | --- | --- | --- | --- | --- |
| react | stock | 960 | 25.7000732421875 | 25.199951171875 | 26.5 |
| react | patched | 960 | 24.3499755859375 | 25.699951171875 | 22.800048828125 |
| hotwire | stock | 960 | 27.0 | 27.2000732421875 | 26.75 |
| hotwire | patched | 960 | 24.300048828125 | 24.10009765625 | 24.5 |
| hotwire-actions | stock | 961 | 26.599853515625 | 26.400146484375 | 26.7000732421875 |
| hotwire-actions | patched | 961 | 25.199951171875 | 24.800048828125 | 25.800048828125 |

### Calls

**(a) Hotwire stock vs patched (spread rule + sample overlap).**

- hotwire rep1: stock printed median 27.2000732421875, patched printed median 24.10009765625; gap 3.0999755859375; wider range 32.7998046875; within noise. Sample overlap (toward lower median): patched below stock min 19.2001953125 = 6/480; stock above patched max 45.199951171875 = 12/480.
- hotwire rep2: stock printed median 26.7500000000, patched printed median 24.5; gap 2.2500000000; wider range 54.89990234375; within noise. Sample overlap (toward lower median): patched below stock min 19.10009765625 = 4/480; stock above patched max 58.0 = 1/480.
- hotwire pooled: stock computed median 27.0, patched computed median 24.300048828125; gap 2.699951171875; wider range 54.89990234375; within noise. Sample overlap (toward lower median): patched below stock min 19.10009765625 = 7/960; stock above patched max 58.0 = 1/960.
- hotwire-actions rep1: stock printed median 26.400146484375, patched printed median 24.800048828125; gap 1.600097656250; wider range 32.800048828125; within noise. Sample overlap (toward lower median): patched below stock min 14.10009765625 = 0/480; stock above patched max 43.599853515625 = 5/481.
- hotwire-actions rep2: stock printed median 26.7000732421875, patched printed median 25.800048828125; gap 0.9000244140625; wider range 37.399902343750; within noise. Sample overlap (toward lower median): patched below stock min 18.60009765625 = 2/481; stock above patched max 48.099853515625 = 2/480.
- hotwire-actions pooled: stock computed median 26.599853515625, patched computed median 25.199951171875; gap 1.399902343750; wider range 41.50000000000; within noise. Sample overlap (toward lower median): patched below stock min 14.10009765625 = 1/961; stock above patched max 48.099853515625 = 2/961.

**(b) React control vs each Hotwire condition (same block).**

- react vs hotwire stock [rep1]: react printed median 25.199951171875, hotwire printed median 27.2000732421875; gap 2.0001220703125; wider 32.7998046875; within noise. Sample overlap (toward lower median): react below hotwire-stock min = 5/480; hotwire-stock above react max = 9/480.
- react vs hotwire-actions stock [rep1]: react printed median 25.199951171875, hotwire-actions printed median 26.400146484375; gap 1.200195312500; wider 32.800048828125; within noise. Sample overlap (toward lower median): react below hotwire-actions-stock min = 0/480; hotwire-actions-stock above react max = 1/481.
- react vs hotwire patched [rep1]: react printed median 25.699951171875, hotwire printed median 24.10009765625; gap 1.599853515625; wider 54.89990234375; within noise. Sample overlap (toward lower median): hotwire-patched below react min = 3/480; react above hotwire-patched max = 22/480.
- react vs hotwire-actions patched [rep1]: react printed median 25.699951171875, hotwire-actions printed median 24.800048828125; gap 0.899902343750; wider 54.89990234375; within noise. Sample overlap (toward lower median): hotwire-actions-patched below react min = 3/480; react above hotwire-actions-patched max = 27/480.
- react vs hotwire stock [rep2]: react printed median 26.5, hotwire printed median 26.7500000000; gap 0.2500000000; wider 54.89990234375; within noise. Sample overlap (toward lower median): react below hotwire-stock min = 0/480; hotwire-stock above react max = 3/480.
- react vs hotwire-actions stock [rep2]: react printed median 26.5, hotwire-actions printed median 26.7000732421875; gap 0.2000732421875; wider 37.00000000000; within noise. Sample overlap (toward lower median): react below hotwire-actions-stock min = 0/480; hotwire-actions-stock above react max = 1/480.
- react vs hotwire patched [rep2]: react printed median 22.800048828125, hotwire printed median 24.5; gap 1.699951171875; wider 45.2998046875; within noise. Sample overlap (toward lower median): react below hotwire-patched min = 0/480; hotwire-patched above react max = 9/480.
- react vs hotwire-actions patched [rep2]: react printed median 22.800048828125, hotwire-actions printed median 25.800048828125; gap 3.000000000000; wider 37.399902343750; within noise. Sample overlap (toward lower median): react below hotwire-actions-patched min = 0/480; hotwire-actions-patched above react max = 3/481.
- react vs hotwire stock [pooled]: react computed median 25.7000732421875, hotwire computed median 27.0; gap 1.2999267578125; wider 54.89990234375; within noise. Sample overlap (toward lower median): react below hotwire-stock min = 5/960; hotwire-stock above react max = 6/960.
- react vs hotwire-actions stock [pooled]: react computed median 25.7000732421875, hotwire-actions computed median 26.599853515625; gap 0.8997802734375; wider 41.50000000000; within noise. Sample overlap (toward lower median): react below hotwire-actions-stock min = 0/960; hotwire-actions-stock above react max = 1/961.
- react vs hotwire patched [pooled]: react computed median 24.3499755859375, hotwire computed median 24.300048828125; gap 0.0499267578125; wider 59.999755859375; within noise. Sample overlap (toward lower median): hotwire-patched below react min = 2/960; react above hotwire-patched max = 5/960.
- react vs hotwire-actions patched [pooled]: react computed median 24.3499755859375, hotwire-actions computed median 25.199951171875; gap 0.8499755859375; wider 59.999755859375; within noise. Sample overlap (toward lower median): react below hotwire-actions-patched min = 0/960; hotwire-actions-patched above react max = 0/961.

**(c) React control: stock-block runs vs patched-block runs (noise reference).**

- react rep1: stock-block printed median 25.199951171875 vs patched-block printed median 25.699951171875; gap 0.500000000000; wider 54.89990234375; within noise. Sample overlap (toward lower median): react-in-stock-blocks below react-in-patched-blocks min = 2/480; react-in-patched-blocks above react-in-stock-blocks max = 19/480.
- react rep2: stock-block printed median 26.5 vs patched-block printed median 22.800048828125; gap 3.699951171875; wider 32.899902343750; within noise. Sample overlap (toward lower median): react-in-patched-blocks below react-in-stock-blocks min = 33/480; react-in-stock-blocks above react-in-patched-blocks max = 2/480.
- react pooled: stock-block computed median 25.7000732421875 vs patched-block computed median 24.3499755859375; gap 1.3500976562500; wider 59.999755859375; within noise. Sample overlap (toward lower median): react-in-patched-blocks below react-in-stock-blocks min = 5/960; react-in-stock-blocks above react-in-patched-blocks max = 0/960.

## Frames 500 shapes cpu4 mounted

Commands `bin/scorecard properties-frames --app=react|hotwire|hotwire-actions --shapes=500 --cpu=4 --runs=20 --panel=mounted`, apps interleaved in ABAB stock/patched blocks with React as control.

Commit `5939974b05f84f8bcf2d21fee9aa4d01f8136152`. Machine `host=grok-bot-vm-414746930 uname=Linux 6.12.115+ x86_64`. Every command printed `frame failures: 0` and `frame runs completed: 20`.

| app | condition | rep | printed median ms | printed p95 ms | printed max ms | slow (>20ms) | samples |
| --- | --- | --- | --- | --- | --- | --- | --- |
| react | stock | 1 | 17.199999999999818 | 34.799999999999955 | 68.40000000000009 | 627 | 2422 |
| react | stock | 2 | 17.100000000000364 | 34.59999999999991 | 69.20000000000005 | 410 | 2505 |
| react | patched | 1 | 17.199999999999818 | 34.799999999999955 | 68.5 | 563 | 2501 |
| react | patched | 2 | 17.199999999999818 | 34.799999999999955 | 69.09999999999991 | 634 | 2431 |
| hotwire | stock | 1 | 17.200000000000273 | 52.5 | 103.59999999999991 | 780 | 2398 |
| hotwire | stock | 2 | 17.200000000000273 | 52.399999999999636 | 104.09999999999991 | 781 | 2405 |
| hotwire | patched | 1 | 17.299999999999955 | 34.80000000000018 | 69.40000000000009 | 645 | 2379 |
| hotwire | patched | 2 | 17.200000000000273 | 35.0 | 207.0999999999999 | 722 | 2318 |
| hotwire-actions | stock | 1 | 17.299999999999955 | 52.299999999999955 | 120.80000000000018 | 780 | 2421 |
| hotwire-actions | stock | 2 | 17.200000000000045 | 52.399999999999864 | 119.79999999999973 | 780 | 2392 |
| hotwire-actions | patched | 1 | 17.299999999999955 | 34.899999999999636 | 68.79999999999995 | 624 | 2330 |
| hotwire-actions | patched | 2 | 17.300000000000068 | 35.0 | 69.29999999999973 | 695 | 2303 |

### Pooled frames (computed from printed samples)

Pooled rows concatenate every printed `frame sample` from rep1 and rep2, then recompute median / p95 / max / slow with the same rules as `Scorecard::Stats` (nearest-rank p95; slow = deltas > 20 ms).

| app | condition | pooled n | computed median ms | computed p95 ms | computed max ms | computed slow (>20ms) |
| --- | --- | --- | --- | --- | --- | --- |
| react | stock | 4927 | 17.199999999999818 | 34.700000000000045 | 69.20000000000005 | 1037 |
| react | patched | 4932 | 17.199999999999818 | 34.799999999999955 | 69.09999999999991 | 1197 |
| hotwire | stock | 4803 | 17.200000000000273 | 52.40000000000009 | 104.09999999999991 | 1561 |
| hotwire | patched | 4697 | 17.299999999999955 | 34.90000000000009 | 207.0999999999999 | 1367 |
| hotwire-actions | stock | 4813 | 17.299999999999727 | 52.30000000000018 | 120.80000000000018 | 1560 |
| hotwire-actions | patched | 4633 | 17.299999999999955 | 34.90000000000009 | 69.29999999999973 | 1319 |

### Calls (frame rule)

**(a) Hotwire stock vs patched.**

- hotwire rep1: stock median 17.200000000000273 p95 52.5 slow 780; patched median 17.299999999999955 p95 34.80000000000018 slow 645; p95 gap 17.69999999999982; slow gap 135; call: patched lower p95.
- hotwire rep2: stock median 17.200000000000273 p95 52.399999999999636 slow 781; patched median 17.200000000000273 p95 35.0 slow 722; p95 gap 17.399999999999636; slow gap 59; call: patched lower p95.
- hotwire pooled (computed): stock median 17.200000000000273 p95 52.40000000000009 slow 1561; patched median 17.299999999999955 p95 34.90000000000009 slow 1367; p95 gap 17.50000000000000; slow gap 194; call: patched lower p95.
- hotwire-actions rep1: stock median 17.299999999999955 p95 52.299999999999955 slow 780; patched median 17.299999999999955 p95 34.899999999999636 slow 624; p95 gap 17.400000000000319; slow gap 156; call: patched lower p95.
- hotwire-actions rep2: stock median 17.200000000000045 p95 52.399999999999864 slow 780; patched median 17.300000000000068 p95 35.0 slow 695; p95 gap 17.399999999999864; slow gap 85; call: patched lower p95.
- hotwire-actions pooled (computed): stock median 17.299999999999727 p95 52.30000000000018 slow 1560; patched median 17.299999999999955 p95 34.90000000000009 slow 1319; p95 gap 17.40000000000009; slow gap 241; call: patched lower p95.

**(b) React vs each Hotwire condition.**

- react vs hotwire stock rep1: react median 17.199999999999818 p95 34.799999999999955 slow 627; hotwire median 17.200000000000273 p95 52.5 slow 780; p95 gap 17.700000000000045; slow gap 153; call: react lower p95.
- react vs hotwire-actions stock rep1: react median 17.199999999999818 p95 34.799999999999955 slow 627; hotwire-actions median 17.299999999999955 p95 52.299999999999955 slow 780; p95 gap 17.500000000000000; slow gap 153; call: react lower p95.
- react vs hotwire patched rep1: react median 17.199999999999818 p95 34.799999999999955 slow 563; hotwire median 17.299999999999955 p95 34.80000000000018 slow 645; p95 gap 2.25E-13; slow gap 82; call: react lower p95.
- react vs hotwire-actions patched rep1: react median 17.199999999999818 p95 34.799999999999955 slow 563; hotwire-actions median 17.299999999999955 p95 34.899999999999636 slow 624; p95 gap 0.099999999999681; slow gap 61; call: react lower p95.
- react vs hotwire stock rep2: react median 17.100000000000364 p95 34.59999999999991 slow 410; hotwire median 17.200000000000273 p95 52.399999999999636 slow 781; p95 gap 17.799999999999726; slow gap 371; call: react lower p95.
- react vs hotwire-actions stock rep2: react median 17.100000000000364 p95 34.59999999999991 slow 410; hotwire-actions median 17.200000000000045 p95 52.399999999999864 slow 780; p95 gap 17.799999999999954; slow gap 370; call: react lower p95.
- react vs hotwire patched rep2: react median 17.199999999999818 p95 34.799999999999955 slow 634; hotwire median 17.200000000000273 p95 35.0 slow 722; p95 gap 0.200000000000045; slow gap 88; call: react lower p95.
- react vs hotwire-actions patched rep2: react median 17.199999999999818 p95 34.799999999999955 slow 634; hotwire-actions median 17.300000000000068 p95 35.0 slow 695; p95 gap 0.200000000000045; slow gap 61; call: react lower p95.
- react vs hotwire stock pooled (computed): react median 17.199999999999818 p95 34.700000000000045 slow 1037; hotwire median 17.200000000000273 p95 52.40000000000009 slow 1561; p95 gap 17.700000000000045; slow gap 524; call: react lower p95.
- react vs hotwire-actions stock pooled (computed): react median 17.199999999999818 p95 34.700000000000045 slow 1037; hotwire-actions median 17.299999999999727 p95 52.30000000000018 slow 1560; p95 gap 17.600000000000135; slow gap 523; call: react lower p95.
- react vs hotwire patched pooled (computed): react median 17.199999999999818 p95 34.799999999999955 slow 1197; hotwire median 17.299999999999955 p95 34.90000000000009 slow 1367; p95 gap 0.100000000000135; slow gap 170; call: react lower p95.
- react vs hotwire-actions patched pooled (computed): react median 17.199999999999818 p95 34.799999999999955 slow 1197; hotwire-actions median 17.299999999999955 p95 34.90000000000009 slow 1319; p95 gap 0.100000000000135; slow gap 122; call: react lower p95.

**(c) React control: stock-block vs patched-block.**

- react rep1: stock-block median 17.199999999999818 p95 34.799999999999955 slow 627; patched-block median 17.199999999999818 p95 34.799999999999955 slow 563; call: react-in-patched-blocks lower slow count.
- react rep2: stock-block median 17.100000000000364 p95 34.59999999999991 slow 410; patched-block median 17.199999999999818 p95 34.799999999999955 slow 634; call: react-in-stock-blocks lower p95.
- react pooled (computed): stock-block median 17.199999999999818 p95 34.700000000000045 slow 1037; patched-block median 17.199999999999818 p95 34.799999999999955 slow 1197; call: react-in-stock-blocks lower p95.

## Frames 500 shapes cpu4 unmounted

Commands `bin/scorecard properties-frames --app=react|hotwire|hotwire-actions --shapes=500 --cpu=4 --runs=20 --panel=unmounted`, apps interleaved in ABAB stock/patched blocks with React as control.

Commit `5939974b05f84f8bcf2d21fee9aa4d01f8136152`. Machine `host=grok-bot-vm-414746930 uname=Linux 6.12.115+ x86_64`. Every command printed `frame failures: 0` and `frame runs completed: 20`.

| app | condition | rep | printed median ms | printed p95 ms | printed max ms | slow (>20ms) | samples |
| --- | --- | --- | --- | --- | --- | --- | --- |
| react | stock | 1 | 17.09999999999991 | 34.100000000000136 | 68.70000000000027 | 163 | 2358 |
| react | stock | 2 | 17.09999999999991 | 34.19999999999982 | 52.59999999999991 | 154 | 2389 |
| react | patched | 1 | 17.100000000000023 | 34.600000000000136 | 69.30000000000018 | 276 | 2459 |
| react | patched | 2 | 17.100000000000023 | 34.5 | 52.5 | 275 | 2440 |
| hotwire | stock | 1 | 17.199999999999818 | 52.200000000000045 | 241.29999999999973 | 781 | 2420 |
| hotwire | stock | 2 | 17.100000000000364 | 52.09999999999991 | 103.19999999999993 | 780 | 2417 |
| hotwire | patched | 1 | 17.0 | 34.700000000000045 | 52.600000000000136 | 354 | 2448 |
| hotwire | patched | 2 | 17.0 | 34.80000000000018 | 69.09999999999991 | 437 | 2424 |
| hotwire-actions | stock | 1 | 17.100000000000136 | 53.5 | 119.80000000000018 | 780 | 2446 |
| hotwire-actions | stock | 2 | 17.09999999999991 | 52.200000000000045 | 103.39999999999964 | 781 | 2444 |
| hotwire-actions | patched | 1 | 17.0 | 34.5 | 104.0 | 321 | 2452 |
| hotwire-actions | patched | 2 | 17.0 | 34.90000000000009 | 86.40000000000009 | 531 | 2413 |

### Pooled frames (computed from printed samples)

Pooled rows concatenate every printed `frame sample` from rep1 and rep2, then recompute median / p95 / max / slow with the same rules as `Scorecard::Stats` (nearest-rank p95; slow = deltas > 20 ms).

| app | condition | pooled n | computed median ms | computed p95 ms | computed max ms | computed slow (>20ms) |
| --- | --- | --- | --- | --- | --- | --- |
| react | stock | 4747 | 17.09999999999991 | 34.100000000000136 | 68.70000000000027 | 317 |
| react | patched | 4899 | 17.100000000000023 | 34.59999999999991 | 69.30000000000018 | 551 |
| hotwire | stock | 4837 | 17.199999999999818 | 52.19999999999982 | 241.29999999999973 | 1561 |
| hotwire | patched | 4872 | 17.0 | 34.799999999999955 | 69.09999999999991 | 791 |
| hotwire-actions | stock | 4890 | 17.100000000000023 | 52.299999999999955 | 119.80000000000018 | 1561 |
| hotwire-actions | patched | 4865 | 17.0 | 34.799999999999955 | 104.0 | 852 |

### Calls (frame rule)

**(a) Hotwire stock vs patched.**

- hotwire rep1: stock median 17.199999999999818 p95 52.200000000000045 slow 781; patched median 17.0 p95 34.700000000000045 slow 354; p95 gap 17.500000000000000; slow gap 427; call: patched lower p95.
- hotwire rep2: stock median 17.100000000000364 p95 52.09999999999991 slow 780; patched median 17.0 p95 34.80000000000018 slow 437; p95 gap 17.29999999999973; slow gap 343; call: patched lower p95.
- hotwire pooled (computed): stock median 17.199999999999818 p95 52.19999999999982 slow 1561; patched median 17.0 p95 34.799999999999955 slow 791; p95 gap 17.399999999999865; slow gap 770; call: patched lower p95.
- hotwire-actions rep1: stock median 17.100000000000136 p95 53.5 slow 780; patched median 17.0 p95 34.5 slow 321; p95 gap 19.0; slow gap 459; call: patched lower p95.
- hotwire-actions rep2: stock median 17.09999999999991 p95 52.200000000000045 slow 781; patched median 17.0 p95 34.90000000000009 slow 531; p95 gap 17.299999999999955; slow gap 250; call: patched lower p95.
- hotwire-actions pooled (computed): stock median 17.100000000000023 p95 52.299999999999955 slow 1561; patched median 17.0 p95 34.799999999999955 slow 852; p95 gap 17.500000000000000; slow gap 709; call: patched lower p95.

**(b) React vs each Hotwire condition.**

- react vs hotwire stock rep1: react median 17.09999999999991 p95 34.100000000000136 slow 163; hotwire median 17.199999999999818 p95 52.200000000000045 slow 781; p95 gap 18.099999999999909; slow gap 618; call: react lower p95.
- react vs hotwire-actions stock rep1: react median 17.09999999999991 p95 34.100000000000136 slow 163; hotwire-actions median 17.100000000000136 p95 53.5 slow 780; p95 gap 19.399999999999864; slow gap 617; call: react lower p95.
- react vs hotwire patched rep1: react median 17.100000000000023 p95 34.600000000000136 slow 276; hotwire median 17.0 p95 34.700000000000045 slow 354; p95 gap 0.099999999999909; slow gap 78; call: react lower p95.
- react vs hotwire-actions patched rep1: react median 17.100000000000023 p95 34.600000000000136 slow 276; hotwire-actions median 17.0 p95 34.5 slow 321; p95 gap 0.100000000000136; slow gap 45; call: hotwire-actions lower p95.
- react vs hotwire stock rep2: react median 17.09999999999991 p95 34.19999999999982 slow 154; hotwire median 17.100000000000364 p95 52.09999999999991 slow 780; p95 gap 17.90000000000009; slow gap 626; call: react lower p95.
- react vs hotwire-actions stock rep2: react median 17.09999999999991 p95 34.19999999999982 slow 154; hotwire-actions median 17.09999999999991 p95 52.200000000000045 slow 781; p95 gap 18.000000000000225; slow gap 627; call: react lower p95.
- react vs hotwire patched rep2: react median 17.100000000000023 p95 34.5 slow 275; hotwire median 17.0 p95 34.80000000000018 slow 437; p95 gap 0.30000000000018; slow gap 162; call: react lower p95.
- react vs hotwire-actions patched rep2: react median 17.100000000000023 p95 34.5 slow 275; hotwire-actions median 17.0 p95 34.90000000000009 slow 531; p95 gap 0.40000000000009; slow gap 256; call: react lower p95.
- react vs hotwire stock pooled (computed): react median 17.09999999999991 p95 34.100000000000136 slow 317; hotwire median 17.199999999999818 p95 52.19999999999982 slow 1561; p95 gap 18.099999999999684; slow gap 1244; call: react lower p95.
- react vs hotwire-actions stock pooled (computed): react median 17.09999999999991 p95 34.100000000000136 slow 317; hotwire-actions median 17.100000000000023 p95 52.299999999999955 slow 1561; p95 gap 18.199999999999819; slow gap 1244; call: react lower p95.
- react vs hotwire patched pooled (computed): react median 17.100000000000023 p95 34.59999999999991 slow 551; hotwire median 17.0 p95 34.799999999999955 slow 791; p95 gap 0.200000000000045; slow gap 240; call: react lower p95.
- react vs hotwire-actions patched pooled (computed): react median 17.100000000000023 p95 34.59999999999991 slow 551; hotwire-actions median 17.0 p95 34.799999999999955 slow 852; p95 gap 0.200000000000045; slow gap 301; call: react lower p95.

**(c) React control: stock-block vs patched-block.**

- react rep1: stock-block median 17.09999999999991 p95 34.100000000000136 slow 163; patched-block median 17.100000000000023 p95 34.600000000000136 slow 276; call: react-in-stock-blocks lower p95.
- react rep2: stock-block median 17.09999999999991 p95 34.19999999999982 slow 154; patched-block median 17.100000000000023 p95 34.5 slow 275; call: react-in-stock-blocks lower p95.
- react pooled (computed): stock-block median 17.09999999999991 p95 34.100000000000136 slow 317; patched-block median 17.100000000000023 p95 34.59999999999991 slow 551; call: react-in-stock-blocks lower p95.

## Mutation records

Diagnostic script `docs/results/stimulus-attrfilter/diag-mut-records.mjs` (output under `docs/results/stimulus-attrfilter/diagnostics/`). Same commit and host. Counts Stimulus MutationObserver records during one 500-shape drag. Diagnostic files include multiple reps; every rep agrees on the counts below.

| condition | app | mode | stimulusRecords |
| --- | --- | --- | --- |
| stock | hotwire | mounted | 561015 |
| stock | hotwire | unmounted | 556920 |
| stock | hotwire-actions | mounted | 561015 |
| stock | hotwire-actions | unmounted | 556920 |
| patched | hotwire | mounted | 0 |
| patched | hotwire | unmounted | 0 |
| patched | hotwire-actions | mounted | 0 |
| patched | hotwire-actions | unmounted | 0 |

Stock Hotwire and Hotwire-actions: mounted 561015 records, unmounted 556920. Patched: 0 on both apps, mounted and unmounted. React stays 0 (no Stimulus observers).

## React wins

Stated from the calls above, without changing the spread / frame rules.

- **Select-all cpu1.** Hotwire stock→patched stays within noise on every rep and pooled (spread rule); the patch barely moves the Hotwire medians. React vs Hotwire stock is also within noise under the range rule, but sample overlap toward React is strong (pooled: React below Hotwire min 35/40 and 35/40 for the two Hotwire apps). React vs Hotwire patched stays within noise and loses most of that overlap. On this cell the patch does not close the React gap the overlap shows against stock Hotwire.
- **Select-all cpu4.** Stock: React vs each Hotwire app is within noise by range, with full sample separation (40/40 and 40/40 pooled). Patched: Hotwire medians drop next to React; React vs patched Hotwire is within noise with almost no separation.
- **Field-edit shapes=500.** Stock: React vs Hotwire within noise by range with strong overlap toward React. Patched: Hotwire medians fall beside React; overlap shrinks.
- **Drag-fanout shapes=500 cpu4.** Every stock→patched and React vs Hotwire cell is within noise; overlap stays thin.
- **Frames shapes=500 cpu4.** Under the frame rule, React wins on p95 against stock Hotwire and stock Hotwire-actions on every mounted and unmounted rep. Against patched Hotwire, React still wins on p95 on every rep shown. One patched Hotwire-actions unmounted rep calls Hotwire-actions on p95 (`34.5` vs React `34.600000000000136`). React's slow-frame count is lower than both Hotwire apps in every mounted and unmounted comparison printed above.

## Noise notes

- React unmounted slow counts were 163/154 in stock blocks vs 276/275 in patched blocks (React code unchanged).
- Patched select-all cpu1 samples are bimodal on both Hotwire apps:
  - hotwire patched rep1: printed median 14.25; 6/20 samples < 8 ms; 12/20 samples ≥ 12 ms
  - hotwire patched rep2: printed median 12.1500244140625; 7/20 samples < 8 ms; 10/20 samples ≥ 12 ms
  - hotwire-actions patched rep1: printed median 5.9500732421875; 11/20 samples < 8 ms; 8/20 samples ≥ 12 ms
  - hotwire-actions patched rep2: printed median 14.300048828125; 5/20 samples < 8 ms; 15/20 samples ≥ 12 ms
- Frame p95 values still jump between ~35 ms and ~52 ms clock steps; slow counts carry more signal than a one-step p95 move.

## Not measured

- Bundle (panel / shared / vendor gzip bytes).
- State lines / panel code lines.
- The scoped Stimulus build `549ac30` (PR 61). This experiment is on document-scoped Stimulus at `5939974` only.

## Raw-data notes

- `raw/invalid-dirty/` holds aborted attempts that printed `not measured` because the worktree was dirty. Kept for provenance; unused in every table above.
- Diagnostics include mutation-record JSON/text and served-asset proofs beside the scorecards.

## Notes

- Headless Chromium was launched with `--disable-frame-rate-limit` and `--disable-gpu-vsync`.
- Stock/patched alternation is ABAB; React is a control, not a Stimulus subject.
- Select-all and field-edit use 20 runs; with outliers, printed p95 is near max.
- Drag-fanout sample counts are per observed geometry write (~480 per command here).
