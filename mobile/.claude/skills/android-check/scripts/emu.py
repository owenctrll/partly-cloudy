#!/usr/bin/env python3
"""Drive the Partly Cloudy app on the Android emulator by what's on screen.

Taps find elements by their visible text or accessibility label (via
uiautomator), so they keep working when the layout moves. Uses the device in
ANDROID_SERIAL if set, else the only one attached.

  emu.py launch                 start (or bring up) the app
  emu.py reload                 reload the JS bundle (Metro must be running)
  emu.py tap LABEL [N]          tap the Nth (default 1st) element whose text or
                                accessibility label starts with LABEL
  emu.py open CITY              tap a location card on the dashboard
  emu.py back                   Android back
  emu.py scroll up|down [PX]    scroll the screen content (default 700px)
  emu.py has LABEL              exit 0 if LABEL is on screen, else 1
  emu.py shot FILE [TOP H]      screenshot to FILE, optionally cropped to the
                                band from y=TOP of height H (device pixels)
  emu.py theme                  print the app theme setting (system/light/dark)
  emu.py theme light|dark|system
                                set the app theme through Settings, then come
                                back to the dashboard
"""
import os
import re
import subprocess
import sys
import tempfile
import time
import xml.etree.ElementTree as ET

PACKAGE = 'com.partlycloudy'
BOUNDS = re.compile(r'\[(\d+),(\d+)\]\[(\d+),(\d+)\]')


def adb(*args, capture=False):
    cmd = ['adb'] + (['-s', os.environ['ANDROID_SERIAL']] if os.environ.get('ANDROID_SERIAL') else []) + list(args)
    result = subprocess.run(cmd, capture_output=True, check=True)
    return result.stdout if capture else None


def wait(seconds):
    time.sleep(seconds)


def nodes():
    """Every element on screen with its label, center and state."""
    adb('shell', 'uiautomator', 'dump', '/sdcard/emu-ui.xml', capture=True)
    xml = adb('exec-out', 'cat', '/sdcard/emu-ui.xml', capture=True)
    found = []
    for node in ET.fromstring(xml).iter('node'):
        match = BOUNDS.match(node.get('bounds', ''))
        if not match:
            continue
        x1, y1, x2, y2 = map(int, match.groups())
        for label in (node.get('text'), node.get('content-desc')):
            if label:
                found.append({
                    'label': label, 'x': (x1 + x2) // 2, 'y': (y1 + y2) // 2,
                    'selected': node.get('selected') == 'true' or node.get('checked') == 'true',
                })
    return found


def find(label, nth=1):
    matches = [n for n in nodes() if n['label'].startswith(label)]
    return matches[nth - 1] if len(matches) >= nth else None


def tap(label, nth=1, settle=1.5):
    node = find(label, nth)
    if not node:
        on_screen = sorted({n['label'][:40] for n in nodes()})
        sys.exit(f'Not on screen: "{label}". Visible labels: {on_screen}')
    adb('shell', 'input', 'tap', str(node['x']), str(node['y']))
    wait(settle)


def to_dashboard():
    for _ in range(5):
        if find('Open menu'):
            return
        adb('shell', 'input', 'keyevent', '4')
        wait(1.2)
    sys.exit('Could not get back to the dashboard.')


def theme(value=None):
    to_dashboard()
    tap('Open menu')
    tap('Settings', settle=2)
    current = next((n['label'].lower() for n in nodes()
                    if n['label'] in ('System', 'Light', 'Dark') and n['selected']), None)
    if value:
        tap(value.capitalize(), settle=1)
    else:
        print(current or 'unknown')
    to_dashboard()


def shot(path, top=None, height=None):
    png = adb('exec-out', 'screencap', '-p', capture=True)
    if top is None:
        with open(path, 'wb') as f:
            f.write(png)
    else:
        with tempfile.NamedTemporaryFile(suffix='.png', delete=False) as f:
            f.write(png)
            full = f.name
        width = subprocess.run(['sips', '-g', 'pixelWidth', full], capture_output=True, text=True).stdout.split()[-1]
        subprocess.run(['sips', '-c', str(height), width, '--cropOffset', str(top), '0', full, '--out', path],
                       capture_output=True, check=True)
        os.unlink(full)
    print(path)


def main(argv):
    if not argv:
        sys.exit(__doc__)
    cmd, args = argv[0], argv[1:]
    if cmd == 'launch':
        adb('shell', 'monkey', '-p', PACKAGE, '-c', 'android.intent.category.LAUNCHER', '1', capture=True)
        wait(4)
    elif cmd == 'reload':
        adb('shell', 'input', 'text', 'RR')
        wait(6)
    elif cmd == 'tap':
        tap(args[0], int(args[1]) if len(args) > 1 else 1)
    elif cmd == 'open':
        to_dashboard()
        # Location cards are labeled "City, ST. ..."; the current-location
        # card says "Current location, City, ST", so it isn't matched.
        tap(args[0], settle=3)
    elif cmd == 'back':
        adb('shell', 'input', 'keyevent', '4')
        wait(1.2)
    elif cmd == 'scroll':
        distance = int(args[1]) if len(args) > 1 else 700
        start, end = (1800, 1800 - distance) if args[0] == 'down' else (1000, 1000 + distance)
        adb('shell', 'input', 'swipe', '540', str(start), '540', str(end), '300')
        wait(1.5)
    elif cmd == 'has':
        sys.exit(0 if find(args[0]) else 1)
    elif cmd == 'shot':
        shot(args[0], *(int(a) for a in args[1:3])) if len(args) >= 3 else shot(args[0])
    elif cmd == 'theme':
        theme(args[0] if args else None)
    else:
        sys.exit(f'Unknown command: {cmd}\n{__doc__}')


if __name__ == '__main__':
    main(sys.argv[1:])
