import React, { useCallback, useMemo, useState } from 'react';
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

const PLACEHOLDER_COLOR = '#64748B';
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
    const [isFocused, setIsFocused] = useState(false);

    const handleClearSearch = useCallback(() => {
      onSearchChange('');
    }, [onSearchChange]);

    const handleFocus = useCallback(() => {
      setIsFocused(true);
    }, []);

    const handleBlur = useCallback(() => {
      setIsFocused(false);
    }, []);

    const containerStyle = useMemo(
      () => [styles.container, horizontal && styles.containerHorizontal],
      [horizontal]
    );

    const searchBoxStyle = useMemo(
      () => [
        styles.searchBox,
        horizontal && styles.searchBoxHorizontal,
        isFocused && styles.searchBoxFocused,
      ],
      [horizontal, isFocused]
    );

    return (
      <View style={containerStyle}>
        <View style={searchBoxStyle}>
          <TextInput
            style={styles.input}
            placeholder="Cari lokasi atau judul laporan..."
            placeholderTextColor={PLACEHOLDER_COLOR}
            value={searchQuery}
            onChangeText={onSearchChange}
            onFocus={handleFocus}
            onBlur={handleBlur}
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
              <Text style={styles.clearText}>×</Text>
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
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 40,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  searchBoxHorizontal: {
    flex: 1,
    minWidth: 220,
    maxWidth: 380,
  },
  searchBoxFocused: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#10B981',
  },
  input: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    paddingVertical: 0,
  },
  clearBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  clearText: {
    fontSize: 14,
    lineHeight: 16,
    color: '#334155',
    fontWeight: '700',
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
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  chipActive: {
    backgroundColor: '#047857',
    borderColor: '#047857',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#065F46',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
});
