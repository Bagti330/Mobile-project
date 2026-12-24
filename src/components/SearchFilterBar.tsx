import React, { useCallback, useMemo } from 'react';
import {
  StyleSheet,
  View,
  TextInput,
  TouchableOpacity,
  Text,
  ScrollView,
} from 'react-native';
import { ReportCategory } from '../types/report';

type CategoryOption = ReportCategory | 'Semua';

interface SearchFilterBarProps {
  searchQuery: string;
  onSearchChange: (text: string) => void;
  selectedCategory: CategoryOption;
  onSelectCategory: (category: CategoryOption) => void;
  horizontal?: boolean;
}

interface CategoryChipProps {
  category: CategoryOption;
  isActive: boolean;
  onSelect: (category: CategoryOption) => void;
}

const CATEGORIES: readonly CategoryOption[] = [
  'Semua',
  'Bencana Alam',
  'Infrastruktur Rusak',
  'Fasilitas Publik',
];

const CLEAR_HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };
const CHIP_HIT_SLOP = { top: 6, bottom: 6, left: 4, right: 4 };

const CategoryChip = React.memo(
  ({ category, isActive, onSelect }: CategoryChipProps) => {
    const handlePress = useCallback(() => {
      onSelect(category);
    }, [category, onSelect]);

    const chipStyle = useMemo(
      () => [styles.chip, isActive && styles.chipActive],
      [isActive]
    );

    const textStyle = useMemo(
      () => [styles.chipText, isActive && styles.chipTextActive],
      [isActive]
    );

    const accessibilityState = useMemo(() => ({ selected: isActive }), [isActive]);

    return (
      <TouchableOpacity
        onPress={handlePress}
        style={chipStyle}
        activeOpacity={0.75}
        hitSlop={CHIP_HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel={`Filter kategori ${category}`}
        accessibilityState={accessibilityState}
      >
        <Text style={textStyle}>{category}</Text>
      </TouchableOpacity>
    );
  }
);

CategoryChip.displayName = 'CategoryChip';

export const SearchFilterBar = React.memo(
  ({
    searchQuery,
    onSearchChange,
    selectedCategory,
    onSelectCategory,
    horizontal = false,
  }: SearchFilterBarProps) => {
    const handleClearSearch = useCallback(() => {
      onSearchChange('');
    }, [onSearchChange]);

    const containerStyle = useMemo(
      () => [styles.container, horizontal && styles.containerHorizontal],
      [horizontal]
    );

    const searchBoxStyle = useMemo(
      () => [styles.searchBox, horizontal && styles.searchBoxHorizontal],
      [horizontal]
    );

    return (
      <View style={containerStyle}>
        <View style={searchBoxStyle}>
          <TextInput
            style={styles.input}
            placeholder="Cari lokasi atau judul laporan..."
            placeholderTextColor="#94a3b8"
            value={searchQuery}
            onChangeText={onSearchChange}
            autoCorrect={false}
            accessibilityRole="search"
            accessibilityLabel="Cari lokasi atau judul laporan"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={handleClearSearch}
              style={styles.clearBtn}
              hitSlop={CLEAR_HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel="Hapus kata kunci pencarian"
            >
              <Text style={styles.clearText}>X</Text>
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={horizontal ? styles.filterScrollHorizontal : undefined}
          contentContainerStyle={styles.filterRow}
        >
          {CATEGORIES.map((cat) => (
            <CategoryChip
              key={cat}
              category={cat}
              isActive={selectedCategory === cat}
              onSelect={onSelectCategory}
            />
          ))}
        </ScrollView>
      </View>
    );
  }
);

SearchFilterBar.displayName = 'SearchFilterBar';

const styles = StyleSheet.create({
  container: {
    marginTop: 10,
    gap: 8,
  },
  containerHorizontal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 38,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  searchBoxHorizontal: {
    flex: 1,
    minWidth: 220,
    maxWidth: 380,
  },
  input: {
    flex: 1,
    fontSize: 13,
    color: '#0f172a',
    paddingVertical: 0,
  },
  clearBtn: {
    paddingHorizontal: 4,
    marginLeft: 6,
  },
  clearText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: 'bold',
  },
  filterScrollHorizontal: {
    flexGrow: 0,
    flexShrink: 1,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 18,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  chipActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  chipTextActive: {
    color: '#ffffff',
  },
});
