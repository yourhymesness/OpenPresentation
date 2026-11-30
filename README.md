# OpenPresentation v0.5.0 Alpha — Experimental Metal Program Preview

**Metal rendering experiment (off-air):** With a Windowed or Fullscreen audience
output running, choose **Preview → Metal 30 FPS · Test** in the Program monitor.
The small Program preview then samples decoded video frames from the existing
audience players and presents them using a Metal-backed view. Click **Frame
Stats** to inspect a rolling ten-second window of frame availability, missed
preview sample deadlines, CPU command-encoding times and operator heartbeat
stalls. With no audience output open, this mode falls back to full-motion
rehearsal playback, including audio.

This is **not yet the shared Metal audience renderer**: live output remains on
the established AVPlayerLayer path, and video clips can still be decoded
independently by Windowed and Fullscreen. The Metal preview is an opt-in test
surface, not a quality/performance guarantee, nor a GPU utilization or true
hardware frame-drop meter. Transparent video, loops, fades, image aspect ratios
and visual timing all need hands-on testing before extending it to audience
outputs. Your existing audio bus is unchanged.

## Previous: v0.4.13 Alpha — Persistent Show Audio Bus

**Next on the roadmap:** v0.5 focuses on Metal-based shared rendering,
performance profiling, and multi-output/edge-blending foundations. The Stream
Deck plugin and authenticated local control interface are now planned for
v0.6; NDI/DeckLink follow later. See [ROADMAP.md](ROADMAP.md) for the staged
milestones and compatibility gates.

**Output changes no longer hand off audio between video players.** One persistent audio bus, mounted independently of Fullscreen, Windowed, and reduced Program previews, owns video soundtracks and audio-only cues for the duration of each media take. Output windows decode the **picture only**, so opening/closing an output cannot restart the sound, produce two copies, or swap the PCM meter connection. New video windows align their picture playhead to the ongoing audio bus when a soundtrack is present. Cue/master gains, mute, transitions, audio settings, and video transport still apply.

This is a larger alpha playback change. Video soft loops use the audio bus's standard gap-minimized loop rather than the old dual-player overlapping audio fade; validate loops, one-shots, video end fades, layered audio and A/V sync on your Mac before a production show. The actual audio playback hardware has not been qualified by CI.

## Previous: v0.4.12 Alpha — Audio Handoff and Meter Recovery

**Opening or closing outputs while a slide is already playing:** Audio-only cues now share one retained AVPlayer and PCM meter tap across Program, Windowed and Fullscreen views, so changing windows does not restart them. Video decoders still render independently on each output, but new decoders stay muted until they have sought to the running slide's current playhead. PCM meter taps stay attached across audio-owner changes, and temporary output priority changes no longer disable authored audio tracks. Playback handoff can involve a short mute while the new decoder seeks; it should not replay the start of the soundtrack. Test this on macOS hardware with loops, fades and eight-video slides before live use.

## Previous: v0.4.11 Alpha — Audio for Program-only Rehearsal

**Rehearse with audio, no audience windows required.** With Windowed Output and Fullscreen Output closed, the Program monitor now plays audio from video backgrounds, video layers, and audio-only cues. Volume, mute, master gain, transition fades, and the configured Audio Settings device still apply. When you open an audience output, its audio takes over automatically: **Fullscreen > Windowed > Program**. Other scopes are muted to prevent doubled sound. Low-load preview also returns to full-motion when no audience output is open so video soundtracks are available in rehearsal. The mixer meters include audible Program sources.

This is still alpha; check video/audio looping, fades, cue mixing and output handoff on a Mac before production use.

## Previous: v0.4.10 Alpha — Fullscreen Rescue and Program-only Rehearsal

**Emergency fullscreen exit:** If you accidentally put Fullscreen Output on the same monitor as the operator, press **⌘⇧F (Command-Shift-F)**. This closes fullscreen audience output and returns to the operator without quitting or clearing the live slide. It also closes Windowed Output if that window was put in macOS fullscreen using the green window button. You can also choose **View → Close Fullscreen Output** when the menu is accessible. **Escape still clears the slide**, as intended.

**Run a show without an audience output:** Leave both **Windowed Output** and **Fullscreen Output** off, switch to **Live**, then click slides or use Next/Previous and Auto as usual. The Program monitor continues to run and displays a **REHEARSAL** indicator. Auto/Shared preview uses full-motion local video when no output window is open. Starting in v0.4.11, this mode also plays audio.

## Previous: v0.4.9 Alpha — Moving Shared Video Preview

The Program monitor now supports **Shared 12 FPS**: it displays reduced-size frames from the existing audience decoders rather than creating additional Program AVPlayers. Select **Preview: Shared 12 FPS** manually to test. **Auto** still begins full-motion, switching to the moving shared view if sustained interface/memory/thermal pressure is reported; the previous black/placeholder fallback is reserved for manual **Low-load**. If no audience output is open, Shared mode uses native full-motion Program playback. Sources are sampled at 360px maximum size; Fullscreen/Windowed audience video frame rates are unchanged.

Known alpha limitations: AVFoundation may not provide pixel buffers for every local video, and the preview can briefly be black before its first frame. Full Video is the compatibility override. Test looping, soft looping, alpha video, audio-disabled media, GIFs and layered transitions before production.

# OpenPresentation v0.4.8 — Adaptive Preview, Not an Arbitrary Video Limit

**Preview: Auto** now keeps **full-motion video even on slides with 8+ videos**, as long as the computer appears responsive. It watches macOS memory-pressure events, serious/critical thermal state, and repeated main-thread heartbeat stalls. If these indicate trouble while an audience output is open, Auto temporarily uses lightweight video placeholders in the **operator Program preview only**; after 30 seconds of stability, it restores the full-motion preview. The badge says why it reduced. Choose **Full Video** to disable automatic reduction or **Low-load** to always prioritize audience playback. The audience video always remains full-motion.

This is a conservative initial signal-based safeguard, **not an accurate hardware video decoder or GPU-load detector**, and it cannot guarantee that a stall will be caught before it occurs. A genuine moving 10–15 fps preview would need its own frame-sampling backend; merely slowing AVPlayer's observer timers does not reduce decoding. Compare Fullscreen-only / Windowed-only / both, and record a short Instruments trace if stalls persist.

# OpenPresentation v0.4.7 — Continuous Audio Meter Gradient & Output Priority

Audio meters now use a **continuous full-height green/yellow/orange/red gradient** revealed by the moving peak level; the bars no longer flip color at fixed thresholds. Pre/Post fader behavior and the short white peak hold are unchanged.

**Protect audience video playback:** The Program monitor has a **Preview: Auto / Full Video / Low-load** menu. Auto (default) detects four or more visible videos when an audience output is open, and temporarily replaces the small Program monitor's video decoding with lightweight placeholders. A visible badge warns when preview is reduced. Fullscreen and Windowed audience outputs continue playing every video at the source frame rate. Choose Full Video for an always-animated operator preview, or Low-load to prioritize output even with fewer clips. This reduces duplicate decoders in heavy shows but does not replace a future shared-frame GPU compositor.

# OpenPresentation v0.4.6 — Native-refresh Peak Meters

The audio mixer now draws **actual peak bars** (instead of RMS average bars), so the white peak-hold line rises with the bar and only separates briefly when the signal falls. The meter's UI uses SwiftUI's native animation timeline rather than a fixed 60 Hz timer, adapting to 60/120/144 Hz displays when macOS permits. Source audio PCM polling stays at 20 Hz. Pre/Post-fader routing and v0.4.5 windowed-output improvements remain intact.

# OpenPresentation v0.4.5 — Windowed Output Performance

Windowed Output has priority over the silent Program monitor when Fullscreen Output is closed. This prevents the audience window from repeatedly seeking to a slow preview under heavy multi-video shows. Main-thread progress observers run less often for non-primary displays **without reducing the video picture's frame rate**. Redundant audio-meter taps on silent and audio-disabled videos are avoided. The v0.4.4 smooth **Pre/Post** mixer design and zero-volume media startup fix are retained.

For stress tests, compare Fullscreen-only, Windowed-only, and both outputs with the same eight-video slide. Check the GIF, text, audio-disabled clips, video fade ends, soft loops, mute/volume changes and transition timing. This is an incremental optimization; a shared multi-output GPU compositor is still planned.

# OpenPresentation v0.4.4 — Smooth Audio Meters and Muted Startup

The mixer now uses 60 Hz smooth ballistics, clearly marked **Pre** cue meters and **Post** Master levels, stereo L/R, 0 to -48 dBFS scale, white peak-hold markers aligned to the meter, and a readable CLIP warning. Master remains an estimated sum, not an audio-device loopback. Video and audio players now apply mute/zero volume before playback resumes to prevent a first-frame sound leak.

# OpenPresentation v0.4.3 Alpha — Live Audio Meters

The Program fader now shows live decoded PCM stereo meters, and the Master fader shows an estimated combined stereo level after the master gain. The Next cue remains idle until it is actually playing. Bars represent RMS audio level, with a white peak-hold line and a red potential-clipping warning. These are **signal-derived meters, not output-device loopback**.

## Earlier highlights

### v0.4.2 — Autosave and crash recovery

Unsaved slide changes are captured to separate recovery snapshots every five seconds and offered at next launch after an interrupted session. Snapshots do not overwrite saved shows or back up media files.

### v0.4.1 — Zoom and Text Outlines

**Blind Editor zoom:** The bottom-left zoom dropdown offers **Zoom to Fill** and percentage presets. Scroll the mouse wheel over the canvas or pinch on a trackpad to zoom in/out. Shift+scroll or the scrollbars pan an enlarged slide. Zoom is a view-only setting; it never changes Program or the saved show.

**Text outlines:** Select a text layer and set **Text outline** color and **Outline width** (in authored pixels). A black outline of 2–4 px around white text helps on busy backgrounds. Outlines render consistently in Preview and Program. Existing shows have no outline unless you enable it.

# OpenPresentation v0.4.0 Alpha — Custom Canvas Sizes

OpenPresentation now supports configurable *authored* canvas dimensions instead of forcing every show to 1920×1080. Select **File → New Show… (⌘N)** and choose a preset or enter custom width and height (64–8192 px). The chooser previews the aspect ratio before you create the show.

Presets include 1920×1080, 1280×720, 3840×2160, portrait 1080×1920 / 2160×3840, square 1080×1080 / 2160×2160, and ultrawide/LED 2560×720 / 3072×768 / 3840×1080. You can also type any valid custom dimensions.

The active canvas size is shown on the operator status bar. Program, Blind editor, thumbnail previews, audience output and windowed output use that ratio; **X/Y/W/H pixel fields use the saved canvas dimensions**. Transparent and inherited backgrounds, multimedia layers, font previews, and eight-point resize handles retain their existing behavior.

**Document compatibility:** New saves use show format v6. Older v1–v5 shows load at **1920×1080** without changing normalized layer positions. There is no in-place Resize Existing Show command yet; that is targeted for v0.4.2. Save a separate copy before experimenting with older show files. An existing v5 reader will not recognize v6 files.

**Test this build:** Create Full HD, portrait, square and ultrawide shows. Add text, shapes, pictures/video, and check editor geometry, thumbnail ratios, external displays, scaling Fit/Fill, Save/Open and the size readout. Try opening an existing show and confirm the ratio remains 16:9. This alpha is provided **AS IS, WITHOUT WARRANTY**; the automated build validates compilation, but it has not been qualified for show-critical use.

---

# OpenPresentation

**Open-source live presentation software for macOS (Apple Silicon first)**, developed by HiTech Productions.

> **ALPHA SOFTWARE — PROVIDED AS IS, WITHOUT WARRANTY.** OpenPresentation has not yet been qualified for show-critical use. Test outputs, video, audio and saved shows before using it at an event.

OpenPresentation is an evolving ProPresenter-style application with a separate **Program** output and **Blind** editor. It supports slide collections, text and shape layers, images/GIFs/video/audio, fullscreen and windowed outputs, transitions, automatic slide advancement, and per-slide audio controls. This project is independent of and not affiliated with Renewed Vision.

## Getting started

1. Install a recent Xcode for macOS (macOS 14 or later is the current project target).
2. Open `OpenPresentation.xcodeproj` in Xcode.
3. Choose the `OpenPresentation` scheme and **My Mac** destination, then press **⌘R**.
4. Add a slide, switch to **Blind** to edit it, then use **Live** to operate the presentation. Select an audience output in application Settings.

There are currently **no distributed signed/notarized app binaries**. The macOS
Build GitHub Actions workflow now publishes an unsigned
`OpenPresentation-macOS-with-StreamDeck` artifact containing a ZIP of the
compiled app, with the Stream Deck installer embedded inside its Resources.
You can also build from Xcode source. An Apple Silicon Mac is the primary
development target; other Mac hardware has not been qualified.

## Stream Deck quick start (Hotkey actions)

### Browser Web Control (experimental)

OpenPresentation now includes a responsive remote-control page for phones,
tablets, and laptops. No controller app is required on those devices; the Mac
still runs OpenPresentation and renders the audience outputs.

1. In the Mac app, open **Settings → Control** and switch on **Enable Web
   Control on local network**. This is **off by default**, independently of
   the loopback-only Stream Deck toggle.
2. Find the Mac's local IP address in **System Settings → Network**.
3. On a device connected to the same trusted local network, browse to
   `http://<Mac-IP>:47393`.
4. Enter the access token shown in **Settings → Control**. The page keeps the
   token only in the current tab's memory; closing or refreshing the tab
   requires connecting again.

The web controller supports slide selection by stable ID, Next/Previous,
Blackout, Clear, Auto/Loop, master volume/mute, and a stereo meter. The existing
`/v1/status`, `/v1/meter`, and `/v1/command/*` API routes are reused. Blind
mode selects a slide without changing Program; Live mode takes it. It serves
from the Mac itself, requires a bearer token for API calls, and does not grant
cross-origin browser access.

**Security limitation:** This alpha serves plain HTTP, so its token and show
commands are not encrypted in transit. **Use it only on an isolated/trusted
production network.** Never expose or forward port 47393 to the internet.
For broader distribution, HTTPS, separate pairing credentials, and stronger
access controls are planned. The original Stream Deck API stays bound to
`127.0.0.1:47392` and is never exposed by enabling Web Control.

### Native Stream Deck companion (experimental)

The source now includes `StreamDeck/org.openpresentation.control.sdPlugin`, a
macOS Stream Deck SDK v2 companion. It controls OpenPresentation **without
keyboard focus** and shows Program slide number and blackout/clear state.

1. Run OpenPresentation. In **Settings → Control**, enable local control.
   In the bundled GitHub Actions app build, click **Install Stream Deck Plugin**
   in the same settings pane to open the included installer in Stream Deck.
   Source-only Xcode builds without the packaged installer disable this button.
2. Download the **OpenPresentation-StreamDeck-Installer** artifact from the
   latest successful macOS Build GitHub Actions run, unzip it, and double-click
   the `.streamDeckPlugin` file. For development, you can instead install
   Elgato's CLI (`npm install -g @elgato/cli`) with Node.js 24+ and Stream Deck
   7.1+, then run `streamdeck link StreamDeck/org.openpresentation.control.sdPlugin`.
3. Open the Stream Deck app and add OpenPresentation's Next, Previous,
   Blackout, Clear, Program Status, **Slide (Choose from List)**,
   Master Volume Up/Down, Master Mute, Master Audio Meter, Auto Transition,
   or Loop Slides actions.

**Choose a slide:** Drag **Slide (Choose from List)** onto any key, click the
key in Stream Deck, then pick the desired slide from the **Slide to control**
dropdown. Use **Refresh slide list** after editing a show. The action tracks
the slide's stable ID, so reordering slides does not change the key's target.
Its key artwork and label follow Program/Preview status. The key graphics are
custom SVGs; active Blackout has a low-rate pulsing indicator (not a GIF).

**Show controls:** Volume Up/Down change the master mix in 5% steps; Mute
toggles the master mute. Auto Transition toggles the currently configured
automatic slide advance: while enabled, its clock icon changes to a large
countdown number (in seconds), with no progress ring; while disabled, the
clock icon returns. Loop Slides toggles the existing auto-advance loop option.
Master Audio Meter displays two 15-segment live L/R bars in green, yellow,
and red with peak-hold markers, refreshed at up to 10 Hz only while the key is
visible. Like the in-app master meter, it estimates the post-fader mix from
active decoded players; it is not a hardware audio-loopback or sample-accurate
final output meter. A short 450 ms peak window prevents intermittent empty
PCM accumulator reads from flashing the external meter to zero. The companion
requests this data from `GET /v1/meter`. Its LED thresholds are calibrated so
yellow begins at about -9 dBFS and red only at -0.5 dBFS, avoiding the
previous misleading red zone around -8 dBFS.
The numeric Slide Slot, Slide Page, and Take Preview actions have been removed
from the plugin catalog. Existing keys configured with those older actions
should be replaced with the dropdown-based Slide action. This iteration
shows titles and status, not slide thumbnails.

The companion reads its token from the same Mac user's OpenPresentation
preferences. The API listens **only on 127.0.0.1:47392**, is off by default,
and requires the token for every request. Status uses `GET /v1/status` and
commands use `POST /v1/command/{next|previous|take|blackout|clear|live|blind|volumeup|volumedown|mute|auto|loop}`,
`POST /v1/command/slide/<number>`, or the stable
`POST /v1/command/slide-id/<UUID>`. Status includes ordered slide titles,
stable slide IDs, and the selected Preview index.
Do not expose this port through tunnels, proxies, or port forwarding. The
companion is an initial developer build; it is not yet a signed Marketplace
plugin or qualified for show-critical control.

### Keyboard-only alternative

OpenPresentation supports a starter Stream Deck layout using Elgato's built-in
**Hotkey** actions. No plugin or network connection is needed yet. OpenPresentation
must be the **frontmost app** for these shortcuts to work; these are not global
shortcuts, so do not rely on them for unattended show control.

| Stream Deck button | Hotkey | Operation |
| --- | --- | --- |
| Take Preview | Command–Shift–Return | Take the selected Preview slide, only in Live mode |
| Program Next | Command–Option–Right Arrow | Advance Program, including while editing in Blind mode |
| Program Previous | Command–Option–Left Arrow | Go backward on Program, including in Blind mode |
| Preview Next / Next Slide | Command–Right Arrow | Advance Preview in Blind mode, or Program in Live mode |
| Preview Previous / Previous Slide | Command–Left Arrow | Move Preview backward in Blind mode, or Program in Live mode |
| Blackout | Command–Shift–B | Toggle Program blackout |
| Clear | Command–Shift–C | Toggle clear slide |
| Live / Blind | Command–Shift–E | Toggle operating mode |

In Stream Deck, drag a **Hotkey** action to each key, record its shortcut,
and label the key. Test with OpenPresentation in front and an audience window
open. The planned native plugin and authenticated local control API will add
background control, key status indicators, and cross-platform integration.

## What's new in v0.3.1 alpha — Visual Font Browser

- **Searchable font browser** in the Blind layer inspector, with installed font-family names displayed in their own typefaces and a sample line (`Aa Bb 123`).
- **Live-on-canvas hover preview**: hover a font to see it on the selected text layer. Leaving the row or closing the browser restores the original, without editing the saved slide or changing Program.
- **Click to apply** the font to that layer, with a single Undo step. Switching slides or layers cancels a pending preview.
- The existing eight-handle resizer and pixel-precise geometry editor from v0.3.0 remain available.

### How to try it

In Blind mode, select a text layer, open the **Font** control in the layer inspector, and search or hover. Move the pointer away to restore the original typeface, or click a choice to commit it. Check that a live Program slide remains unchanged until deliberately taken again.

## What's in v0.3.0 alpha

- **Eight resize handles** (four corners, four edge midpoints) for visual layers; resize width and height independently.
- Optional **Lock ratio** switch in layer attributes when an image/video should keep its visual frame aspect ratio.
- Precise **X, Y, W and H** attributes in pixels on the active presentation canvas (X/Y measure the layer's top-left corner).
- Existing Blind/Live workflow, media rendering and show-file format retained.

Older v5 show documents remain compatible: the aspect-lock setting is optional. Starting in v0.3.2, image/video layers default to locked proportions when the field is absent, while older shape/text layers remain free-resize by default. **Variable project canvas sizes are available starting in v0.4.0.** The v0.3.1 font hover browser previews in Blind only.

## Limitations

- Changing the canvas of an existing show is not yet supported. Set the canvas for new shows; older shows open at Full HD. Physical outputs use Fit/Fill against the chosen canvas.
- Image/video media file references and the companion `.media` folder must be kept together when moving a show.
- This release has **not** completed a full macOS Xcode build or performance qualification here; CI on GitHub is intended to catch integration failures, and device testing is required for UI behavior.
- Layer geometry is clamped to the canvas. Overlapping or very small elements may need exact pixel entry rather than dragging.

## Project structure

- `OpenPresentation/App`: application entry point and native menu handling
- `OpenPresentation/Core`: show models, geometry, snapping and playback sequencing
- `OpenPresentation/Interface`: operator UI and Blind layer editor
- `OpenPresentation/Rendering`: Program/output rendering and media playback
- `OpenPresentation/Storage`: show-file loading and saving
- `Tests`: portable model tests

## Contributing and bugs

Open a GitHub Issue with reproducible steps, expected behavior, actual behavior, and your macOS/Xcode versions. For visual glitches, attach screenshots or a screen recording. Read [CONTRIBUTING.md](CONTRIBUTING.md) and [ROADMAP.md](ROADMAP.md) before proposing large features.

Website: [hitechproductions.com](https://www.hitechproductions.com/) · Feature requests/support: [william.hymes@hitechproductions.com](mailto:william.hymes@hitechproductions.com)

## License

[Apache License 2.0](LICENSE). OpenPresentation is provided **AS IS**, without warranties or guarantees. See the license for details.

### Autosave and recovery (v0.4.2 alpha)

OpenPresentation keeps **local emergency recovery snapshots every five seconds when the authored show has unsaved changes**; it also checks when the app loses focus. It keeps the newest snapshot and two backups, stored under your macOS user's **Application Support/OpenPresentation/Recovery** folder, **not** in your original `.json` show or its `.media` companion directory. A successful manual Save clears the active recovery snapshots. Normal Quit (including choosing Don't Save) discards the active draft; an unexpected crash or Force Quit does not.

On reopening after an interruption, choose **Recover** to restore the newest available unsaved show, **Later** to leave the recovery data intact, or **Discard Recovery** to delete that draft. Recovered work opens as **unsaved** and does **not** automatically go to the audience output. Review the recovery and choose Save or Save As yourself. Media files are **referenced by their original paths** rather than duplicated, so keep source media available. Recovery is not a substitute for real backups.

**Safe test:** create a disposable test show, add a slide and edit it, look for the “Recovery saved” status in the operator footer (allow at least 10 seconds), then use **Apple menu → Force Quit → OpenPresentation → Force Quit**. Reopen OpenPresentation and select Recover. Verify changes, and save to a test `.json` file. Don't do this while a show is live; Force Quit will immediately interrupt all output.

## Live audio meters (v0.4.3)

The Program and Master faders now include stereo RMS bars with a brief peak hold and
red clipping warning. A local MediaToolbox audio tap reads decoded PCM from each
file-based AVPlayerItem without modifying the samples. The meters will be silent
when no audience output is playing, and the **Next** fader stays idle until its
slide is on Program. The master display follows mute/gain and shows **EST**:
independent audio and video players are mixed downstream by macOS, so the
summed level is a *signal-derived estimate*, **not** a calibrated, sample-accurate
Core Audio hardware/device loopback. It does not meter other apps. Audio taps
support local file media, not HLS; unusual formats may lack meter data.

For live events, always verify levels with the physical audio interface or mixing
console. Test local stereo clips, looped background audio, video clips with
embedded audio, fade behaviors, and moving between Windowed/Fullscreen outputs.
