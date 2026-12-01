import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from './App';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe('App', () => {
  it('a viewer sees the items list without write actions', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Items' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add item' })).toBeNull();
  });

  it('a manager can add items', () => {
    window.localStorage.setItem('role', 'manager');
    render(<App />);
    expect(screen.getByRole('button', { name: 'Add item' })).toBeTruthy();
  });
});
