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
  onSearchFocus?: () => void;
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

const PLACEHOLDER_COLOR = '#85948E';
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
    onSearchFocus,
  }: SearchFilterBarProps) => {
    const [isFocused, setIsFocused] = useState(false);

    const handleClearSearch = useCallback(() => {
      onSearchChange('');
    }, [onSearchChange]);

    const handleFocus = useCallback(() => {
      setIsFocused(true);
      onSearchFocus?.();
    }, [onSearchFocus]);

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
    gap: 10,
  },
  containerHorizontal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 42,
    borderWidth: 1,
    borderColor: '#DCE5E1',
  },
  searchBoxHorizontal: {
    flex: 1,
    minWidth: 200,
    maxWidth: 360,
  },
  searchBoxFocused: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#2F6F5E',
  },
  input: {
    flex: 1,
    fontSize: 13,
    color: '#1E2925',
    paddingVertical: 0,
  },
  clearBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#EFF4F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  clearText: {
    fontSize: 14,
    lineHeight: 16,
    color: '#64746F',
    fontWeight: '700',
  },
  filterScrollHorizontal: {
    flexGrow: 0,
    flexShrink: 1,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 1,
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCE5E1',
  },
  chipActive: {
    backgroundColor: '#2F6F5E',
    borderColor: '#2F6F5E',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#235347',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
});
