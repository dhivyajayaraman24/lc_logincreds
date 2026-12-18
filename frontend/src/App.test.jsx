import { render, screen } from '@testing-library/react';

import App from './App.jsx';

test('renders the private preview login shell', () => {
  render(<App />);

  expect(
    screen.getByRole('heading', { name: 'Reviewer sign in' }),
  ).toBeInTheDocument();
});
