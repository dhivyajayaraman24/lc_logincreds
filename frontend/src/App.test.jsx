import { render, screen } from '@testing-library/react';

import App from './App.jsx';

test('renders the private preview login shell', () => {
  // run_id=da60dfbf123e4c26be560528b7b2c746; task_id=TASK-002;
  // AC-002 verifies the frontend renders the Private Demo Login shell.
  render(<App />);

  expect(
    screen.getByRole('heading', { name: 'Private Demo Login' }),
  ).toBeInTheDocument();
});
