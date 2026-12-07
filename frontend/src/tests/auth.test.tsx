import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { authService } from '../services/authService';
import { dashboardService } from '../services/dashboardService';

vi.mock('../services/authService', () => ({
  authService: {
    getMe: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
  },
}));

vi.mock('../services/dashboardService', () => ({
  dashboardService: {
    getSummary: vi.fn(),
    getRecentActivity: vi.fn(),
  },
}));

function renderWithRouter(initialPath: string) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('Authentication forms & validation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(authService.getMe).mockRejectedValue(new Error('Unauthorized'));
  });

  it('toggles password visibility and displays API errors on failed login', async () => {
    const user = userEvent.setup();
    vi.mocked(authService.login).mockRejectedValue(new Error('Invalid email/username or password.'));

    renderWithRouter('/login');

    const identifierInput = await screen.findByLabelText(/email or username/i);
    const passwordInput = screen.getByLabelText(/^password$/i);
    expect(passwordInput).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: /show password/i }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    await user.type(identifierInput, 'analyst_01');
    await user.type(passwordInput, 'WrongPass!1');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/invalid email\/username or password/i);
  });

  it('validates registration password match client-side and submits valid registration', async () => {
    const user = userEvent.setup();
    vi.mocked(authService.register).mockResolvedValue({
      message: 'Registered',
      user: {
        id: 1,
        full_name: 'Ananya Sharma',
        username: 'ananya_sec',
        email: 'ananya@example.com',
        is_active: true,
        created_at: '2026-12-07T10:00:00Z',
        updated_at: '2026-12-07T10:00:00Z',
      },
    });

    renderWithRouter('/register');

    await user.type(await screen.findByLabelText(/full name/i), 'Ananya Sharma');
    await user.type(screen.getByLabelText(/email address/i), 'ananya@example.com');
    await user.type(screen.getByLabelText(/^username$/i), 'ananya_sec');
    await user.type(screen.getByLabelText(/^password$/i), 'CyberSec#2026');
    await user.type(screen.getByLabelText(/^confirm password$/i), 'Mismatch#2026');
    await user.click(screen.getByRole('button', { name: /register/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/do not match/i);
    expect(authService.register).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText(/^confirm password$/i));
    await user.type(screen.getByLabelText(/^confirm password$/i), 'CyberSec#2026');
    await user.click(screen.getByRole('button', { name: /register/i }));

    await waitFor(() => {
      expect(authService.register).toHaveBeenCalledWith({
        full_name: 'Ananya Sharma',
        email: 'ananya@example.com',
        username: 'ananya_sec',
        password: 'CyberSec#2026',
        confirm_password: 'CyberSec#2026',
      });
    });

    // Redirected to login with success banner
    expect(await screen.findByText(/registration successful/i)).toBeInTheDocument();
  });

  it('renders authenticated dashboard when session cookie is valid', async () => {
    vi.mocked(authService.getMe).mockResolvedValue({
      id: 1,
      full_name: 'Ananya Sharma',
      username: 'ananya_sec',
      email: 'ananya@example.com',
      is_active: true,
      created_at: '2026-12-07T10:00:00Z',
      updated_at: '2026-12-07T10:00:00Z',
    });
    vi.mocked(dashboardService.getSummary).mockResolvedValue({
      total_datasets: 2,
      total_records: 5000,
      total_storage_bytes: 204800,
      valid_datasets_count: 2,
      warning_datasets_count: 0,
      latest_dataset: null,
    });
    vi.mocked(dashboardService.getRecentActivity).mockResolvedValue({
      items: [],
      total: 0,
      limit: 8,
      offset: 0,
    });

    renderWithRouter('/dashboard');

    expect(await screen.findByText(/welcome back, ananya sharma/i)).toBeInTheDocument();
    expect(screen.getByText('5,000')).toBeInTheDocument();
  });
});
