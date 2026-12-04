# Google Flow 8-Second Clips (`@WhiteboardStyle` & `@TutorOwl`)

Drop your pre-rendered 8-second Google Flow video clips (`1280x720`, 30fps, H.264 MP4) into this folder to give Professor Owl rich animated whiteboard scenes:

- `owl_intro_whiteboard.mp4` — Professor Owl welcoming the student next to a clean classroom whiteboard.
- `whiteboard_step_demo.mp4` — Animated whiteboard demonstration showing step-by-step math models.
- `whiteboard_skip_count.mp4` — Skip-counting / array demonstration clip.
- `whiteboard_fraction_bars.mp4` — Equivalent fraction bars visual clip.
- `owl_celebrate_recap.mp4` — Professor Owl celebrating with a gold star recap.
- `default_whiteboard_8s.mp4` — Generic fallback clip if a storyboard references a new `clipKey`.

> If a clip file is not present on disk yet, `videoWorker.js` automatically generates a clean 8-second `1280x720` classroom whiteboard clip via FFmpeg so the ElevenLabs TTS + `ffprobe` + `tpad` freeze-frame + `concat` pipeline always succeeds end-to-end.
