import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { authService } from '../services/authService';
import { datasetService } from '../services/datasetService';

vi.mock('../services/authService', () => ({
  authService: {
    getMe: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
  },
}));

vi.mock('../services/datasetService', () => ({
  datasetService: {
    uploadDataset: vi.fn(),
    listDatasets: vi.fn(),
    getDatasetDetails: vi.fn(),
    getDatasetPreview: vi.fn(),
    downloadDataset: vi.fn(),
    deleteDataset: vi.fn(),
  },
}));

const mockUser = {
  id: 1,
  full_name: 'Analyst One',
  username: 'analyst1',
  email: 'analyst1@example.com',
  is_active: true,
  created_at: '2026-12-07T10:00:00Z',
  updated_at: '2026-12-07T10:00:00Z',
};

function renderAuthenticated(initialPath: string) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('Module 02 dataset management UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(authService.getMe).mockResolvedValue(mockUser);
  });

  it('validates non-CSV rejection and handles valid CSV upload', async () => {
    const user = userEvent.setup({ applyAccept: false });
    vi.mocked(datasetService.uploadDataset).mockResolvedValue({
      message: 'Dataset uploaded and preliminary inspection completed.',
      dataset: {
        id: 10,
        user_id: 1,
        original_filename: 'cicids_test.csv',
        file_size: 1024,
        total_records: 50,
        total_columns: 5,
        duplicate_count: 0,
        total_missing_values: 0,
        validation_status: 'valid',
        validation_message: 'Preliminary CSV validation passed.',
        created_at: '2026-12-07T11:00:00Z',
        updated_at: '2026-12-07T11:00:00Z',
        column_names: ['Flow Duration', 'Label'],
        missing_values: { 'Flow Duration': 0, Label: 0 },
        column_types: { 'Flow Duration': 'integer', Label: 'categorical/string' },
        numeric_stats: {},
        label_candidates: [],
        inspection_notice: 'Preliminary dataset inspection only.',
      },
    });

    renderAuthenticated('/datasets/upload');

    const fileInput = await screen.findByLabelText(/choose csv dataset file/i);
    const badFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    await user.upload(fileInput, badFile);
    expect(await screen.findByRole('alert')).toHaveTextContent(/only csv/i);

    const csvFile = new File(['Flow Duration,Label\n100,BENIGN\n'], 'cicids_test.csv', {
      type: 'text/csv',
    });
    await user.upload(fileInput, csvFile);
    await user.click(screen.getByRole('button', { name: /upload & validate/i }));

    expect(
      await screen.findByRole('heading', { name: /preliminary inspection complete/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /open dataset details/i })).toHaveAttribute(
      'href',
      '/datasets/10',
    );
  });

  it('renders dataset library and confirms before deleting a dataset', async () => {
    const user = userEvent.setup();
    vi.mocked(datasetService.listDatasets).mockResolvedValue({
      items: [
        {
          id: 42,
          user_id: 1,
          original_filename: 'unsw_sample.csv',
          file_size: 4096,
          total_records: 120,
          total_columns: 8,
          duplicate_count: 1,
          total_missing_values: 0,
          validation_status: 'warning',
          validation_message: '1 duplicate row detected.',
          created_at: '2026-12-07T11:00:00Z',
          updated_at: '2026-12-07T11:00:00Z',
        },
      ],
      total: 1,
      page: 1,
      page_size: 10,
      total_pages: 1,
    });
    vi.mocked(datasetService.deleteDataset).mockResolvedValue({
      message: "Dataset 'unsw_sample.csv' deleted successfully.",
    });

    renderAuthenticated('/datasets');

    expect(await screen.findByText('unsw_sample.csv')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /delete unsw_sample\.csv/i }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm delete/i }));
    await waitFor(() => {
      expect(datasetService.deleteDataset).toHaveBeenCalledWith(42);
    });
  });

  it('renders dataset details, label candidates, and preview rows', async () => {
    vi.mocked(datasetService.getDatasetDetails).mockResolvedValue({
      id: 7,
      user_id: 1,
      original_filename: 'ids2018.csv',
      file_size: 2048,
      total_records: 1,
      total_columns: 2,
      duplicate_count: 0,
      total_missing_values: 0,
      validation_status: 'valid',
      validation_message: 'Preliminary CSV validation passed.',
      created_at: '2026-12-07T11:00:00Z',
      updated_at: '2026-12-07T11:00:00Z',
      column_names: ['Dst Port', 'Label'],
      missing_values: { 'Dst Port': 0, Label: 0 },
      column_types: { 'Dst Port': 'integer', Label: 'categorical/string' },
      numeric_stats: {
        'Dst Port': { count: 1, missing_count: 0, non_finite_count: 0, min: 443, max: 443, mean: 443, std: 0 },
      },
      label_candidates: [
        {
          column_name: 'Label',
          reason: 'Column name matches common network intrusion target/label naming.',
          sample_values: ['Benign'],
          distinct_sample_count: 1,
          note: 'Preliminary detection only; user confirmation required in future modules.',
        },
      ],
      inspection_notice: 'Preliminary dataset inspection only.',
    });
    vi.mocked(datasetService.getDatasetPreview).mockResolvedValue({
      dataset_id: 7,
      original_filename: 'ids2018.csv',
      columns: ['Dst Port', 'Label'],
      rows: [{ 'Dst Port': '443', Label: 'Benign' }],
      page: 1,
      page_size: 20,
      total_records: 1,
      total_columns: 2,
      total_pages: 1,
      missing_values_summary: { 'Dst Port': 0, Label: 0 },
      total_missing_values: 0,
    });

    renderAuthenticated('/datasets/7');

    expect(await screen.findByText(/candidate label \/ target columns/i)).toBeInTheDocument();
    expect(screen.getAllByText('Benign').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/dataset row preview/i)).toBeInTheDocument();
  });
});
