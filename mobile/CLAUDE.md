# Partly Cloudy mobile app

React Native 0.87 (plain React Native CLI, no Expo), Android only for now.
Don't add iOS steps or touch `ios/`. The backend in `../backend` belongs to
teammates; don't change it without asking. Sample data uses Stillwater, OK.

## Git

- Stage and commit only `mobile/`. Leave other changes in the repo alone,
  even if they show up in `git status`.
- A new branch starts from the branch you're on, never from `main`.
- Never commit, merge or push to `main` without asking first. Ask before
  any push.
- Commit messages: a sentence-case summary, then a short plain-English body
  saying what changed and why. No Claude attribution or Co-Authored-By lines.

## Accessibility (required)

All UI must meet WCAG 2.x AA:
- Text contrast at least 4.5:1 (3:1 for large text). Icons and controls
  people need to see at least 3:1. Check new colors with a script before
  using them.
- Interactive and meaningful elements get `accessibilityRole`,
  `accessibilityLabel` and `accessibilityState` where it applies; purely
  decorative images are hidden from screen readers.
- Touch targets about 44dp or larger. Never use color alone to carry meaning.

## Code conventions

- Colors come from the theme (`useTheme`, `useThemedStyles`, and
  `src/constants/theme.ts`); no hardcoded colors in components except the
  sky cards' fixed sky art.
- Every `Text` style starts from a `typography` entry so it gets a font
  family.
- Weather icons are generated: change `scripts/build-weather-icons.js`, run
  `node scripts/build-weather-icons.js`, and never hand-edit
  `src/assets/meteocons/`. A new weather condition also needs the
  `WeatherCondition` type, the NWS and text mapping in
  `src/services/weather.ts`, both maps in `WeatherIcon.tsx`, `SKY_FOR` in
  `SkyCard.tsx`, `TINT_FOR` in `src/utils/skyTint.ts`, and tests in
  `__tests__/weatherCondition.test.ts`.
- Match the surrounding code's comment style: comments explain why, in
  plain sentences.

## Checking work

- `npx tsc --noEmit` and `npx eslint <changed files>` must pass.
- `npx jest` must pass. Native modules (Firebase, safe area, storage,
  location, Lottie) are mocked in `jest.setup.js`; a new native library
  needs a mock there too.
- Anything visible: check it on the emulator in both themes with the
  `android-check` skill.
- The backend needs Firebase credentials only the user has, so features
  that depend on it can't be fully checked here. Say so instead of
  claiming they work.

## Skills

- `android-check`: emulator checks (see above).
- `react-native-skills` (from Vercel): general React Native guidance. Many
  rules assume Expo, Reanimated or FlashList, which this app doesn't use.
  Don't add a library just because a rule suggests one; ask first.

## Design

- The sky card design page (https://claude.ai/artifact/97PTWjnpHN5xUHW5ayZRH4)
  is a port of `SkyCard.tsx` that teammates review. When `SkyCard.tsx`
  changes, update the page to match.
