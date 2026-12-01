import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdminSkills from './AdminSkills';

const { from, adminCall, toast } = vi.hoisted(() => ({ from: vi.fn(), adminCall: vi.fn(), toast: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from } }));
vi.mock('@/lib/adminApi', () => ({ adminCall }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));

const setupQueries = (skills: unknown[] = [], categories: unknown[] = [{ id: 'cat-1', name: 'Frontend', sort_order: 10 }]) => {
  from.mockImplementation((table: string) => ({
    select: () => ({
      order: async () => ({ data: table === 'skills' ? skills : categories, error: null }),
    }),
  }));
};

describe('AdminSkills', () => {
  beforeEach(() => {
    setupQueries();
    adminCall.mockReset().mockResolvedValue({ success: true });
    toast.mockReset();
  });

  it('uses category-level Add skill and fills both fields from a skill preset', async () => {
    render(<AdminSkills />);

    fireEvent.click(await screen.findByRole('button', { name: 'Add skill' }));
    fireEvent.click(screen.getByRole('button', { name: 'Node.js' }));

    expect(screen.getByRole('heading', { name: 'Add a skill to Backend' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Skill name' })).toHaveValue('Node.js');
    expect(screen.getByRole('combobox', { name: 'Category' })).toHaveValue('Backend');

    fireEvent.click(document.querySelector('.admin-skill-form button[type="submit"]')!);
    await waitFor(() => expect(adminCall).toHaveBeenCalledWith(expect.objectContaining({
      action: 'skill_create',
      skill: expect.objectContaining({ name: 'Node.js', category: 'Backend' }),
    })));
  });

  it('creates a category from the top action and shows it as a skill group', async () => {
    adminCall.mockResolvedValueOnce({ category: { id: 'cat-ai', name: 'AI Tools', sort_order: 20 } });
    render(<AdminSkills />);

    fireEvent.click(await screen.findByRole('button', { name: 'Add category' }));
    fireEvent.change(screen.getByLabelText('New category name'), { target: { value: 'AI Tools' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create category' }));

    await waitFor(() => expect(adminCall).toHaveBeenCalledWith(expect.objectContaining({ action: 'skill_category_create', name: 'AI Tools' })));
    expect(await screen.findByRole('region', { name: 'AI Tools skills' })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'AI Tools skills' })).getByRole('button', { name: 'Add skill' })).toBeInTheDocument();
  });

  it('uses the accessible confirmation dialog before deleting a skill', async () => {
    setupQueries(
      [{ id: 'skill-1', name: 'React', percentage: 80, color: 'hsl(174 72% 56%)', category: 'Frontend', featured: true, sort_order: 10 }],
    );
    render(<AdminSkills />);

    fireEvent.click(await screen.findByRole('button', { name: 'Delete React' }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent(/React.*removed from the portfolio/i);

    fireEvent.click(screen.getByRole('button', { name: 'Delete skill' }));
    await waitFor(() => expect(adminCall).toHaveBeenCalledWith({
      action: 'skill_delete',
      id: 'skill-1',
    }));
  });
});
