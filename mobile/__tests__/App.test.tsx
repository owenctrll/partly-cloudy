/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text } from 'react-native';
import App from '../App';

// Firebase is mocked in jest.setup.js with nobody signed in, so the app
// should get past its loading screen and show the login screen.
test('shows the login screen when signed out', async () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<App />);
  });
  const text = renderer.root.findAllByType(Text).map(node => node.props.children);
  expect(text).toContain('Partly Cloudy');
  expect(text).toContain('Severe weather alerts for the places you care about.');
});
