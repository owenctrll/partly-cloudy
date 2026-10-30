---
name: android-check
description: Check a Partly Cloudy mobile change on the Android emulator - reload the app, open a location, tap controls by their label, switch light/dark theme, and take cropped screenshots. Use after any visible change in mobile/ (screens, components, styles, icons, colors) before calling it done, or when asked to look at the app.
---

# Checking a change on the Android emulator

The app is Android-only for now and runs on the `Medium_Phone` emulator with
Metro serving `mobile/`. `scripts/emu.py` drives it by what's on screen
(text and accessibility labels), so don't tap fixed coordinates.

Run it with `python3 -I mobile/.claude/skills/android-check/scripts/emu.py <command>`.
`emu.py` with no arguments prints every command.

## Before you start

1. `adb devices` should list an emulator. If none, ask the user to start
   `Medium_Phone`; don't start or wipe one yourself.
2. If nothing answers on port 8081 (`lsof -i :8081`), Metro isn't running.
   Ask the user to start it; it runs in their terminal.
3. Note the theme setting with `emu.py theme`, so you can put it back.

## The usual check

```
emu.py reload                 # needed for new assets (JSON, images); code changes hot-reload
emu.py open "Stillwater"      # a saved city's card; the user's mocks use Stillwater, OK
emu.py tap "7-Day"            # any visible text or accessibility label
emu.py scroll down
emu.py shot <scratchpad>/check.png 300 900   # crop to the part that changed
```

Then look at the screenshot. Crop to the area that changed; a full screen
shot of 1080×2400 is hard to judge.

Check **both themes** for anything with color: `emu.py theme dark`, open the
screen again, screenshot, then restore the theme you noted with
`emu.py theme <light|dark|system>`. Changing the emulator's system dark mode
does nothing unless the app is set to System.

## Rules

- Screenshots go in the session scratchpad, never in the repo.
- Put the theme back the way you found it, and say so.
- If you change code just to see something (sample data, forcing a
  condition), back the file up first, restore it afterward, and confirm with
  `grep` that the temporary change is gone.
- A tap that fails prints the labels it can see. Use them instead of
  guessing coordinates.
- Hot reload sometimes doesn't pick up a change. `emu.py reload` before
  deciding a change didn't work.
- If a screen needs data the saved cities don't have (a rare weather
  condition, an alert), say so; forcing it temporarily is fine under the
  rule above.

## Notes

- `open CITY` matches location cards ("Stillwater, OK. ..."). The
  current-location card is labeled "Current location, ..." and is tapped
  with `tap "Current location"`.
- The Settings theme control is a set of radio buttons named System, Light
  and Dark; `emu.py theme` reads which one is selected.
- With more than one device attached, set `ANDROID_SERIAL`.
