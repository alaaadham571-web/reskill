// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LandingAuth } from '../../src/components/LandingAuth';
import { ApiError } from '../../src/lib/api';

const apiRequest = vi.fn();
vi.mock('../../src/lib/api', async (orig) => {
  const actual = await orig<typeof import('../../src/lib/api')>();
  return { ...actual, apiRequest: (...a: unknown[]) => apiRequest(...a), setSessionTokens: vi.fn() };
});

const fakeUser = { id: 1, name: 'Maya', email: 'student@reskill.edu', role: 'STUDENT' };

describe('LandingAuth (frontend)', () => {
  beforeEach(() => {
    apiRequest.mockReset();
    apiRequest.mockResolvedValue({});
  });

  it('F1. shows real-time validation errors for a bad email and short password', async () => {
    const user = userEvent.setup();
    render(<LandingAuth onAuthenticated={vi.fn()} />);
    const email = screen.getByLabelText(/email/i);
    await user.clear(email);
    await user.type(email, 'not-an-email');
    await user.tab();
    expect(await screen.findByText(/enter a valid university or personal email/i)).toBeInTheDocument();

    const pw = screen.getByLabelText(/^password$/i);
    await user.clear(pw);
    await user.type(pw, 'short');
    await user.tab();
    expect(await screen.findByText(/at least 8 characters/i)).toBeInTheDocument();
  });

  it('F2. does not call the API when the form is invalid', async () => {
    const user = userEvent.setup();
    render(<LandingAuth onAuthenticated={vi.fn()} />);
    await user.clear(screen.getByLabelText(/email/i));
    await user.click(screen.getByRole('button', { name: /enter reskill workspace/i }));
    expect(apiRequest).not.toHaveBeenCalled();
  });

  it('F3. successful login posts credentials and hands the user to onAuthenticated', async () => {
    apiRequest.mockResolvedValue({ accessToken: 'a', refreshToken: 'r', user: fakeUser });
    const onAuth = vi.fn();
    const user = userEvent.setup();
    render(<LandingAuth onAuthenticated={onAuth} />);
    await user.click(screen.getByRole('button', { name: /enter reskill workspace/i }));
    await waitFor(() => expect(onAuth).toHaveBeenCalledWith(fakeUser));
    expect(apiRequest).toHaveBeenCalledWith(
      '/auth/login',
      expect.objectContaining({ method: 'POST', skipAuth: true }),
    );
  });

  it('F4. shows the server error message on a failed login (401)', async () => {
    apiRequest.mockImplementationOnce(async () => {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    });
    const user = userEvent.setup();
    render(<LandingAuth onAuthenticated={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: /enter reskill workspace/i }));
    expect(await screen.findByText(/invalid email or password/i)).toBeInTheDocument();
  });
});
