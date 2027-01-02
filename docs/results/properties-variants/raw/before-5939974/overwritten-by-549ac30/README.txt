These nine files (properties-bundle-*, properties-state-lines-*, properties-suite-*) were moved here from /workspace/shootout-properties-actions-results/ on 2027-01-02.

That folder holds the benchmark run at commit 5939974b05f84f8bcf2d21fee9aa4d01f8136152. On 2027-01-02 at about 09:43-09:44 JST, a later run at commit 549ac30e1bdb9f9197bf1006ef54bb0563ca45b1 accidentally overwrote the original bundle, state-lines and suite files for react, hotwire and hotwire-actions, and appended rows to ../run-log.tsv. The two files properties-suite-hotwire.txt and properties-suite-hotwire-actions.txt here are incomplete: only their header was written. The original 5939974 outputs were lost in that overwrite.

The nine commands were rerun at 5939974 in a separate worktree on 2027-01-02, 10:30-10:31 JST. Those results replace the lost files and are in ../rerun-static-5939974/, with their own run-log.tsv and machine.txt.

The latency and frames files in the parent folder are the original 5939974 results and were not changed. The parent run-log.tsv was left as it was and still contains the rows appended by the later run.
