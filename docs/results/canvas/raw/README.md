# Canvas scorecard raw reports

These files are the verbatim stdout/stderr transcripts from Naofumi's canvas scorecard run on host `grok-bot-vm-414746930`, commit `0851652ae68a4c24cbcc7417195bc83c21e93ca0`, 2026-12-31 23:37–23:59 JST. See `run-log.md` and `machine.txt`.

The `canvas-frames-*.txt` files here keep every summary line (median, p95, max, slow count, sample count, runs completed) but omit the per-sample `frame sample N:` lines so the paste into the results PR would fit. Everything else in this directory is complete, including every latency per-run sample.

The full, untrimmed raw files are archived off-repo by the experimenter at `/workspace/shootout-canvas-results/` on host `grok-bot-vm-414746930`. The sha256 digests below identify those archived originals. The frames files in this repo are trimmed copies, so their sha256 will not match.

```
9d148bfa6e937f8913611d1cf6d94684c0ce1d0e6a974b575047b24081f9c687  canvas-bundle-hotwire.txt
e49869f5218ddcf0241e765dac21584bd5c090c54bdcccaa58e31b4d4aa13271  canvas-bundle-react.txt
ed28bb8ed2663e6bac2c88b8648f11a7d254d413632d233f0426e2f5e0cef33f  canvas-frames-s1-cpu1-hotwire.txt
c8d2600a94c7be4ec0e5ac73d9ffa589023c222af99a1787a6a8cf4fb1036268  canvas-frames-s1-cpu1-react.txt
df9dd3a1e729516acaa7800194f60d58305e855699e7eba8d826d982836dd626  canvas-frames-s1-cpu4-hotwire.txt
d4d382c8b7d5fc6b1ecdcf2e6c38ac8276a340fb760704f587d6cb2cde63f8d6  canvas-frames-s1-cpu4-react.txt
e7c2599f9cecf48f0ee8e9dd1fbff7b76980e6e7ce679cde8f42601b16fd5d5c  canvas-frames-s50-cpu1-hotwire.txt
4c78ffe1258a64e8976ae0d879ee0854f186714b1cd476dbec59fdcb6204a4c8  canvas-frames-s50-cpu1-react.txt
19bd778f3e58a6cc78cdad04d0752f33adfe65aa8b46d731b1b11d0922a601c2  canvas-frames-s50-cpu4-hotwire.txt
2ed0a663f117ca518eaf31a9155c5fd196ba77f5342c676027cee05a441f7a6c  canvas-frames-s50-cpu4-react.txt
c91a40bc26a04af3c24173e8107a0c817fd47751d31a871bf3bf2e1eb605cc16  canvas-frames-s500-cpu1-hotwire.txt
0389588812cf29f8e32917498a023c16917ddf6f44851118467fc1c73cf2eba2  canvas-frames-s500-cpu1-react.txt
9d171f697d15d1593d994c71e21421463124ff0e381fb1e2cd25824f839af5c9  canvas-frames-s500-cpu4-hotwire.txt
bc819e8f3e28e6267e83f0b8804c01058c460440a52113b4a5b5f5531c5d437a  canvas-frames-s500-cpu4-react.txt
f0491b35c0f13277c2b6c1f0eaaefcecbd82aeefb13cef4bf967f6ffc54242f7  canvas-latency-hotwire.txt
660102b693636323a46130e032245458f0987a59727bf049108c715df6d54bb9  canvas-latency-react.txt
e955e42dbca5d03c022cbee818406a389d9fff20bdbdcd83874a4645f21dfea7  canvas-state-lines-hotwire.txt
a3ac34919381a5c9a2636463ff69f752e85a356dd5051e13a4df5e3166e8932d  canvas-state-lines-react.txt
20ac0058467db13f1052d7f6632d0cf32f704aad821c0461169aae4e82caadb3  canvas-suite-hotwire.txt
4b3a7538b9d72507cee22246f377b4215773e4de91d03f57563cb3d34686ed61  canvas-suite-react.txt
1ad3eefa21ac329e20a5dc8cb3898120a6b5301d5a759926ed1974a4876fec6e  machine.txt
926041b808451a171bd43d943eea36f8b6917843b8838a489c8cb48d246dbda7  run-log.md
```
