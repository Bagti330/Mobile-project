import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SearchFilterBar } from '@/components/SearchFilterBar';

describe('SearchFilterBar', () => {
  it('invokes onSearchChange when user types into search input', async () => {
    const onSearchChange = jest.fn();
    const onSelectCategory = jest.fn();

    await render(
      <SearchFilterBar
        searchQuery=""
        onSearchChange={onSearchChange}
        selectedCategory="Semua"
        onSelectCategory={onSelectCategory}
      />
    );

    const searchInput = screen.getByLabelText('Cari lokasi atau judul laporan');
    await fireEvent.changeText(searchInput, 'Banjir Klojen');

    expect(onSearchChange).toHaveBeenCalledWith('Banjir Klojen');
  });

  it('shows clear search button when query is non-empty and clears query on press', async () => {
    const onSearchChange = jest.fn();

    const { rerender } = await render(
      <SearchFilterBar
        searchQuery=""
        onSearchChange={onSearchChange}
        selectedCategory="Semua"
        onSelectCategory={jest.fn()}
      />
    );

    expect(screen.queryByLabelText('Hapus kata kunci pencarian')).toBeNull();

    await rerender(
      <SearchFilterBar
        searchQuery="Jalan Rusak"
        onSearchChange={onSearchChange}
        selectedCategory="Semua"
        onSelectCategory={jest.fn()}
      />
    );

    const clearButton = screen.getByLabelText('Hapus kata kunci pencarian');
    await fireEvent.press(clearButton);

    expect(onSearchChange).toHaveBeenCalledWith('');
  });

  it('updates category selection callback and reflects accessibilityState.selected', async () => {
    const onSelectCategory = jest.fn();

    const { rerender } = await render(
      <SearchFilterBar
        searchQuery=""
        onSearchChange={jest.fn()}
        selectedCategory="Semua"
        onSelectCategory={onSelectCategory}
      />
    );

    const allChip = screen.getByLabelText('Filter kategori Semua');
    const disasterChip = screen.getByLabelText('Filter kategori Bencana Alam');
    const infraChip = screen.getByLabelText('Filter kategori Infrastruktur Rusak');

    expect(allChip.props.accessibilityState).toEqual({ selected: true });
    expect(disasterChip.props.accessibilityState).toEqual({ selected: false });

    await fireEvent.press(infraChip);
    expect(onSelectCategory).toHaveBeenCalledWith('Infrastruktur Rusak');

    await rerender(
      <SearchFilterBar
        searchQuery=""
        onSearchChange={jest.fn()}
        selectedCategory="Infrastruktur Rusak"
        onSelectCategory={onSelectCategory}
      />
    );

    expect(
      screen.getByLabelText('Filter kategori Infrastruktur Rusak').props
        .accessibilityState
    ).toEqual({ selected: true });
    expect(
      screen.getByLabelText('Filter kategori Semua').props.accessibilityState
    ).toEqual({ selected: false });
  });

  it('renders cleanly in horizontal desktop layout mode', async () => {
    await render(
      <SearchFilterBar
        searchQuery="Taman"
        onSearchChange={jest.fn()}
        selectedCategory="Fasilitas Publik"
        onSelectCategory={jest.fn()}
        horizontal={true}
      />
    );

    expect(screen.getByLabelText('Cari lokasi atau judul laporan')).toBeTruthy();
    expect(
      screen.getByLabelText('Filter kategori Fasilitas Publik').props
        .accessibilityState
    ).toEqual({ selected: true });
  });

  it('invokes optional onSearchFocus callback when search input is focused', async () => {
    const onSearchFocus = jest.fn();

    await render(
      <SearchFilterBar
        searchQuery=""
        onSearchChange={jest.fn()}
        selectedCategory="Semua"
        onSelectCategory={jest.fn()}
        onSearchFocus={onSearchFocus}
      />
    );

    const searchInput = screen.getByLabelText('Cari lokasi atau judul laporan');
    await fireEvent(searchInput, 'focus');

    expect(onSearchFocus).toHaveBeenCalledTimes(1);
  });
});
