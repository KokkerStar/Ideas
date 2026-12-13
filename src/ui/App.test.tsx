// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App', () => {
  it('renders the app heading and welcome line', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Ideas' })).toBeDefined();
    expect(screen.getByText('Tu zamieszkają Twoje pomysły.')).toBeDefined();
  });
});
