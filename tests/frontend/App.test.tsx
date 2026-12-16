// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App';

vi.mock('../../src/lib/wsClient', () => ({
  wsClient: { connect: vi.fn(), disconnect: vi.fn(), subscribe: vi.fn(() => () => {}) },
}));
vi.mock('../../src/lib/api', async (orig) => {
  const actual = await orig<typeof import('../../src/lib/api')>();
  return { ...actual, apiRequest: vi.fn().mockResolvedValue({ notifications: [] }), setSessionTokens: vi.fn() };
});
// Keep page bodies out of the way: these tests target routing + role guards.
vi.mock('../../src/components/DiscoverMatches', () => ({ DiscoverMatches: () => <div>discover-page</div> }));
vi.mock('../../src/components/ExchangesWorkspace', () => ({ ExchangesWorkspace: () => <div>exchanges-page</div> }));
vi.mock('../../src/components/SkillsPortfolio', () => ({ SkillsPortfolio: () => <div>skills-page</div> }));
vi.mock('../../src/components/ModerationConsole', () => ({ ModerationConsole: () => <div>moderation-page</div> }));
vi.mock('../../src/components/AdminDashboard', () => ({ AdminDashboard: () => <div>admin-page</div> }));

function mockSession(role: string | null) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      role
        ? { ok: true, json: async () => ({ accessToken: 'a', refreshToken: 'r', user: { id: 1, name: 'T', email: 't@x.io', role } }) }
        : { ok: false, json: async () => ({}) },
    ),
  );
}

describe('App routing and role guards (frontend)', () => {
  beforeEach(() => {
    window.location.hash = '';
  });

  it('F5. unauthenticated visitors see the landing/login page', async () => {
    mockSession(null);
    render(<App />);
    expect(await screen.findByRole('button', { name: /enter reskill workspace/i })).toBeInTheDocument();
  });

  it('F6. a student sees only student navigation (no Moderation / Admin links)', async () => {
    mockSession('STUDENT');
    render(<App />);
    const nav = (await screen.findAllByRole('navigation', { name: /workspace navigation/i }))[0];
    expect(nav).toHaveTextContent('Discover Matches');
    expect(nav).not.toHaveTextContent('Moderation Queue');
    expect(nav).not.toHaveTextContent('Admin Analytics');
  });

  it('F7. navigating between pages updates the view and the URL hash', async () => {
    mockSession('STUDENT');
    const user = userEvent.setup();
    render(<App />);
    expect(await screen.findByText('discover-page')).toBeInTheDocument();
    const nav = screen.getAllByRole('navigation', { name: /workspace navigation/i })[0];
    await user.click(Array.from(nav.querySelectorAll('button')).find((b) => /exchanges/i.test(b.textContent || ''))!);
    expect(await screen.findByText('exchanges-page')).toBeInTheDocument();
    expect(window.location.hash).toBe('#/exchanges');
  });

  it('F8. a student deep-linking to #/admin is kept off the admin page (route guard)', async () => {
    window.location.hash = '#/admin';
    mockSession('STUDENT');
    render(<App />);
    await screen.findAllByRole('navigation', { name: /workspace navigation/i });
    expect(screen.queryByText('admin-page')).not.toBeInTheDocument();
    expect(await screen.findByText('discover-page')).toBeInTheDocument();
  });

  it('F9. an admin lands on the analytics dashboard and sees the Admin link', async () => {
    mockSession('ADMIN');
    render(<App />);
    await waitFor(() => expect(screen.getByText('admin-page')).toBeInTheDocument());
    expect(screen.getAllByRole('navigation', { name: /workspace navigation/i })[0]).toHaveTextContent('Admin Analytics');
  });
});
