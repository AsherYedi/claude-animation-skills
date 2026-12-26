# Unseen Layer production pipeline

Read this at the start of every scheduled run. It turns the owner's instructions (in the scheduled
task's prompt) into concrete commands. All paths are relative to `unseen-layer/` unless stated.

## 0. Pre-flight (every run)

1. `bash bootstrap.sh` — installs node deps, piper-tts, the Indonesian voice and Whisper (cached in
   `~/.cache/unseen-layer/models`, ~700 MB on a fresh container, a few minutes).
2. Buffer (read-only in TEST): `get_account` → org "My organization" `6b202830e1b2429d922181d0`;
   `list_channels` → TikTok `unseen.layer` `6b20286bb77058c040bfe2a5`; `get_channel` (queue paused?
   `defaultToReminders` must stay false for automatic publishing); `list_posts` with
   `status: ["scheduled","needs_approval","draft"]` for that channel. If ≥ 7 pending videos: skip
   production and report. If Buffer tools are missing from the session: report it, still produce.
3. Read `history/history.json`. Pick a topic not covered (same mechanism counts as covered).
   Rotate content pillars; avoid reusing a hook pattern used in the last 5 entries.

## 0b. Growth strategy (owner request 2026-12-26: "cariin strategi lain supaya video kita laku")

Where this section and an older rule below disagree, this section wins. Accuracy rules never bend.

**What the first 13 posts showed** (Buffer metrics read 2026-12-26; small sample, treat as leads, not laws):
2,322 views, 47 likes, 0 comments, 0 shares. Nine posts from GPS on (without ATM): median 195 views, average
watch about 26% of the video. Best: "Lampu merah" 713 views and 37% watched; "Lift" 37% watched, 240 views.
Both are about *being kept waiting*. The weakest on watch % (GPS 19%, rice cooker 24%, QRIS 25%, kabel laut 26%)
explain how a device works without an annoyance the viewer feels. Posting hour showed no clear pattern.
All 14 videos shared: near-black frames (3-22% of the picture lit in the first 3 s), several empty first
frames, a slow first 3 s, and the same second beat ("Dari luar cuma X. Tapi ayo turun satu lapis").
Brightness did NOT predict views within these videos, but all were dark, so the bright look is a test.

**Rules for every new video**
1. *Topic = a daily annoyance or worry first, mechanism second.* The viewer must be able to say "ini gue
   banget" before any science. At least 5 of 7 videos come from this cluster (menunggu, macet, antre, sinyal,
   baterai, WiFi, uang, tagihan listrik). Backlog, verify before use: antrean sebelah selalu lebih cepat;
   sinyal hilang di konser padahal bar penuh; HP mati padahal baterai masih 15%; WiFi lemot di kamar;
   loading macet di 99%; kabel earphone selalu kusut; hujan sebentar langsung banjir; AC nyala tapi nggak
   dingin; token listrik cepat habis; kenapa ngantuk di mobil.
2. *Look:* call `setTheme('day')` first in build() (ivory background, big type). Reference episode for all
   new work: `episodes/macet-tanpa-sebab`. The black look is retired unless the topic needs darkness.
3. *Frame 0 is the ad.* Subject on screen, large, already moving, with the hook text. No pop-in from an
   empty stage. qa.py now fails a video whose first frame is empty or static.
4. *Voice starts within 0.3 s* with the annoyance itself; the contradiction lands before 3 s.
5. *No "Dari luar cuma...", no "Tapi ayo turun satu lapis".* Go straight from hook to the first cause.
   Vary the ending too: not always "Jadi, X bukan Y".
6. *Something new on screen every 2-3 s* (new shot, object or state). One idea per shot, objects large.
7. *30-34 s* (about 70 words). Average watch is 8-14 s, so shorter raises the share watched.
8. *Payoff the viewer can use or retell* ("Macetnya bisa berhenti di kamu"): that is what gets shared. No
   engagement bait, no "like/follow/share/komen".
9. *Caption = the question people would type in search*, then a half answer. 2-4 relevant hashtags.
10. Keep the AI label on. It is required, and evidence on whether it costs reach is mixed.

**Measure (every run, read-only):** `list_posts` with `includeMetrics: true`. Judge only posts older than 48 h.
For each: views, averageTimeWatched / duration, reactions, shares. Compare 'day' videos with the baseline
above (195 views, 26%). Put a 3-line reading in the run report, and use it to choose the next topic: make
another video in the cluster of the best recent post, drop a cluster after 3 posts below the median.
Do not rewrite these rules from one post. After 7 'day' videos, say plainly whether the change worked.

## 1. Research → `sources.json`

At least two credible sources per key claim (standards bodies, vendor docs, peer-reviewed papers,
government/university pages). Record `{claim, sources:[{title,url,publisher,type}], confidence}`,
plus `misconceptions` and `nuances_kept` (e.g. "TRIM usually, not always"). If you cannot verify,
pick another topic. Never invent URLs: only cite pages that a search actually returned.

## 2. Episode files → `episodes/<slug>/`

- `narration.json`: segments → chunks. `show` = subtitle (≤ 44 chars, `*word*` = orange emphasis),
  `say` = what the voice reads. Respell English terms for the Indonesian voice, e.g.
  file→`fail`, SSD→`es es de`, Recycle Bin→`Rii-saikel bin`, hard disk→`hardisk`, recovery→`rikoferi`.
  Target 30–34 s total: about 70 words (QA accepts 30–45). One idea per segment.
- `scene.js`: `export async function build(ctx) { ...; return t => {...} }`. Use `seg(id)`/`ch(id,i)`
  for every timing so animation follows the real narration. Reuse `engine/lib/prims.js`
  (fileCard, bin, blockGrid, padlock, pulse, trace, arm...) and add new reusable prims there.
  Copy `episodes/macet-tanpa-sebab/scene.js` as the reference for structure ('day' theme, one shot per
  beat, labels, layer meter, payoff). Wrap title text in `<span>` so it stays readable on any object. Do not call `signature()`.
- Script style (owner request 2026-12-15: "jangan monoton"). The reference is
  `episodes/macet-tanpa-sebab/narration.json` (section 0b wins over these where they differ). Rules:
  1. Hook in the first 3 s: a concrete thing the viewer does ("Kamu hapus file...") + a short
     twist ("Hilang? *Belum tentu.*"). Never open with a definition or "Tahukah kamu".
  2. Talk to the viewer ("kamu", "ayo"), conversational Indonesian, no textbook phrasing.
  3. Vary rhythm: mix 2-3 word punches with longer lines. No run of 3+ same-shaped sentences.
  4. At least one "Tapi..." turn where the expectation flips; say it out loud in the visual too.
  5. One concrete image/metaphor per idea (coret nama di daftar isi, membisiki SSD), and the
     scene must show exactly that image while it is spoken (sync camera moves to the chunk).
  6. At most 2 rhetorical questions. Payoff line mirrors the hook and is a one-liner people repeat.
  7. Accuracy beats punch: keep hedges like "biasanya", "sering" where the fact is not universal.
- `cues.json`: sound effects at `seg:<id>.start|end±s` or `chunk:<id>.<i>.start|end±s`
  (types: click tick toss thud whoosh scratch rise ping sweep lock).

## 3. Produce → `productions/<YYYY-MM-DD>-<slug>/`

```bash
P=productions/<date>-<slug>; E=episodes/<slug>
python3 tools/tts.py $E $P                                   # engine auto: Gemini TTS, Piper fallback
python3 tools/transcribe.py $P/narration.wav $P/timing.json   # pronunciation check before rendering
node engine/render.mjs <slug> $P stills 1,5,10,15,20,25,30,35,40 /tmp/stills   # look at them
bash tools/render.sh <slug> $P                                # 4 parallel ranges, ~1 min -> video_silent.mp4
python3 tools/mix.py $E $P $P/video_silent.mp4 $P/final.mp4
python3 tools/qa.py $P                                        # qa.json + qa_contact.png
node engine/render.mjs <slug> $P stills <hook-time> /tmp/th && cp /tmp/th/t_*.png $P/thumbnail.png
```

Look at the stills and `qa_contact.png` yourself (Read the PNG). Fix and re-render at most 2 times.
Delete `video_silent.mp4` and `narration.wav` only after QA (keep `timing.json`).

Brand rules the engine already enforces: palette #101010 / #F5E9D4 / #E87824 / #777777,
Inter Tight + Inter + JetBrains Mono, layer meter top-left (LAPISAN 0n · name), subtitles centred
at y≈1300–1500 (clear of TikTok's bottom caption zone and right-hand buttons; 'day' puts them on a charcoal plate), title question in the
hook. NO closing signature/outro card (owner decision 2026-12-15): end on the payoff visual.
Keep labels out of the top 180 px.

## 4. Artifacts (per production)

`final.mp4`, `thumbnail.png`, `script.txt` (spoken script, display spelling), `caption.txt`
(5–15 words + 2–4 hashtags incl. #UnseenLayer), `sources.json`, `metadata.json`
(topic, category, title, hook, duration, style, QA summary + manual review notes, caption,
hashtags, mode, buffer: {post_id, status, due_at} or null), `qa.json`, `qa_contact.png`, `timing.json`.

## 5. Publishing by mode

- TEST: no Buffer writes.
- REVIEW: `upload_asset` with `file:{name:"final.mp4", size:<bytes>}` → PUT the file with
  `curl --fail-with-body -X PUT --data-binary @final.mp4 "<upload.url>"` → poll `list_assets` until
  ready → `create_post` with `saveToDraft: true`, `schedulingType: "automatic"`, TikTok channel only,
  `metadata.tiktok.isAiGenerated: true`.
- AUTONOMOUS: same upload, then `create_post` `mode: "addToQueue"`, `schedulingType: "automatic"`,
  `metadata.tiktok.isAiGenerated: true`. Before creating, `list_posts` and make sure no post with the
  same caption/asset exists (retry safety). Record post id, status and `dueAt` from the response.
  A queued post is not a published post.

## 6. History + persistence

Append an entry to `history/history.json` (fields listed in the owner's Section 17), then commit
`productions/<dir>` and `history/history.json` and push to `claude/relaxed-darwin-ltpq5d`
(fetch + merge if it moved; never force-push). Never commit credentials or `~/.cache` models.

## Voice (owner decision 2026-12-15)

The owner rejected the Piper voice: female and too monotone. Required: a MALE narrator with lively
intonation (naik-turun), calm but curious. Engine `auto` in tools/tts.py uses Gemini TTS
(generativelanguage.googleapis.com, key injected by the environment's network secret, header
x-goog-api-key) with the voice named in narration.json `tts.voice`; keep that voice the same across
videos. If Gemini fails (no key, quota), tts.py falls back to Piper and records `fallback_reason` in
timing.json: treat that as a QA failure for publishing (TEST/REVIEW may still produce for preview) and
report it as a blocker. Gemini reads `show` text directly, so respellings in `say` are Piper-only.

Gemini TTS notes (learned 2026-12-15):
- Model: `gemini-3.8-flash-tts` (stable). It answers a WAV container; older models answer raw PCM.
  tts.py handles both. Re-check the model list if a request 404s (preview models get retired).
- Prompt layout matters: a plain style preamble gets READ ALOUD by 3.8. tts.py sends
  `### DIRECTOR'S NOTES` + style + `#### TRANSCRIPT` + text, which keeps directions out of the take.
- Use `mode: single-take` (default). Per-segment requests on short texts made the model improvise
  lines, read the directions and repeat sentences, and they hit the free-tier per-minute quota (429).
- The single take is cut into segments by ASR (Whisper transcribes each stretch between pauses; a cut
  goes where the spoken text so far matches the script so far). It prints the letter error per cut:
  all within a few letters is good. `tts.tempo` (1.05) speeds the take with ffmpeg atempo to hold 30-45 s.
- Since 2026-12-26 tts.py itself drops the director's notes Gemini reads aloud, caps pauses
  (`tts.max_pause`) and refuses a take that skipped the hook (then just request a new one). mix.py evens out the
  voice and hits -14 LUFS with a static gain + limiter. Do not patch these by hand any more.
- Set `UL_RAW_OUT=/path/take.wav` to keep the raw take and `UL_TAKE_IN=/path/take.wav` to re-split it
  without another API call (saves quota).
- Buffer media upload host `uploads.buffer.com` is allowed in the Default environment (added 2026-12-15).

Scheduled runs and GitHub (learned 2026-12-15): the first scheduled run could clone this public repo
but its push was refused ("repository not authorized"), so its episode files were lost (history was
reconstructed from its report). If push fails, still record the Buffer post id in the final report.
The fix is on the owner's side: add AsherYedi/claude-animation-skills as a repository of the scheduled task.
Before choosing a topic, also read Buffer list_posts (sent + scheduled captions) as a second history source.
Buffer Ideas titled "UL-HISTORY: <topic>" (list_ideas, includeUntagged) are history notes too; read them.

## Known limitations (as of 2026-12-15)

- Gemini TTS free-tier quota for TTS models is not confirmed; one request per video is used to stay
  within small daily limits. On HTTP 429 the tool retries with backoff.
- MP4s are stored in this public git repo (~12 MB each at CRF 18). Fine for months; move to R2 or prune later.
