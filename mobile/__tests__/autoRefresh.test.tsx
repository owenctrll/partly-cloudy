import React from 'react';
import { AppState } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { useIsFocused } from '@react-navigation/native';
import {
  AUTO_REFRESH_EVERY_MS,
  AUTO_REFRESH_RETURN_GAP_MS,
  useAutoRefresh,
} from '../src/utils/useAutoRefresh';
import { keepWhereFailed } from '../src/services/weather';

jest.mock('@react-navigation/native', () => ({ useIsFocused: jest.fn() }));

const refresh = jest.fn();
let appStateListener: (state: string) => void;
const removeListener = jest.fn();

function Harness({ enabled = true }: { enabled?: boolean }) {
  useAutoRefresh(refresh, enabled);
  return null;
}

let renderer: ReactTestRenderer.ReactTestRenderer;
const mount = (enabled = true) =>
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<Harness enabled={enabled} />);
  });
const rerender = () =>
  ReactTestRenderer.act(() => {
    renderer.update(<Harness />);
  });

describe('useAutoRefresh', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    refresh.mockClear();
    removeListener.mockClear();
    (useIsFocused as jest.Mock).mockReturnValue(true);
    Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, listener: (state: string) => void) => {
      appStateListener = listener;
      return { remove: removeListener };
    }) as never);
  });

  afterEach(() => {
    ReactTestRenderer.act(() => renderer.unmount());
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('leaves the first load to the screen, then refreshes every few minutes', () => {
    mount();
    expect(refresh).not.toHaveBeenCalled();
    jest.advanceTimersByTime(AUTO_REFRESH_EVERY_MS);
    expect(refresh).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(AUTO_REFRESH_EVERY_MS);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('stops in the background and refreshes on reopening after a while', () => {
    mount();
    appStateListener('background');
    jest.advanceTimersByTime(AUTO_REFRESH_EVERY_MS * 3);
    expect(refresh).not.toHaveBeenCalled();
    appStateListener('active');
    expect(refresh).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(AUTO_REFRESH_EVERY_MS);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('does not refresh on a quick switch away and back', () => {
    mount();
    appStateListener('background');
    jest.advanceTimersByTime(AUTO_REFRESH_RETURN_GAP_MS - 1);
    appStateListener('active');
    expect(refresh).not.toHaveBeenCalled();
  });

  it('does not stack timers when the app becomes active twice', () => {
    mount();
    appStateListener('active');
    appStateListener('active');
    jest.advanceTimersByTime(AUTO_REFRESH_EVERY_MS);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('waits while another screen is on top and catches up on return', () => {
    mount();
    (useIsFocused as jest.Mock).mockReturnValue(false);
    rerender();
    jest.advanceTimersByTime(AUTO_REFRESH_EVERY_MS * 2);
    expect(refresh).not.toHaveBeenCalled();
    (useIsFocused as jest.Mock).mockReturnValue(true);
    rerender();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('does nothing until enabled', () => {
    mount(false);
    jest.advanceTimersByTime(AUTO_REFRESH_EVERY_MS * 2);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('stops on leaving the screen for good', () => {
    mount();
    ReactTestRenderer.act(() => renderer.unmount());
    jest.advanceTimersByTime(AUTO_REFRESH_EVERY_MS * 2);
    expect(refresh).not.toHaveBeenCalled();
    expect(removeListener).toHaveBeenCalled();
    mount();
  });
});

describe('keepWhereFailed', () => {
  it('keeps what a failed place last showed', () => {
    expect(keepWhereFailed({ a: 'warning' }, {}, ['a'])).toEqual({ a: 'warning' });
  });

  it('clears an alert that ended at a place that loaded fine', () => {
    expect(keepWhereFailed({ a: 'warning' }, {}, [])).toEqual({});
  });

  it('uses new data where it loaded and does not invent entries', () => {
    expect(keepWhereFailed({ a: 'old', b: 'old' }, { a: 'new' }, ['b', 'c'])).toEqual({ a: 'new', b: 'old' });
  });
});
