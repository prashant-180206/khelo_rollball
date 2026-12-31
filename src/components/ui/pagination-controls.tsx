import { Text, View } from 'react-native';

import { Button } from '@/components/ui/button';

type PaginationControlsProps = {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  onPageChange: (page: number) => void;
};

export function PaginationControls({
  page,
  pageSize,
  totalItems,
  totalPages,
  onPageChange,
}: PaginationControlsProps) {
  if (totalItems <= pageSize) return null;

  const firstItem = page * pageSize + 1;
  const lastItem = Math.min((page + 1) * pageSize, totalItems);

  return (
    <View className="flex-row flex-wrap items-center justify-between gap-3 pt-2">
      <Text className="text-xs text-foreground-muted">
        Showing {firstItem}-{lastItem} of {totalItems}
      </Text>
      <View className="flex-row items-center gap-2">
        <Button
          label="Previous"
          disabled={page === 0}
          onPress={() => onPageChange(page - 1)}
          testID="pagination-previous"
        />
        <Text className="text-xs text-foreground-secondary">
          Page {page + 1} of {totalPages}
        </Text>
        <Button
          label="Next"
          disabled={page + 1 >= totalPages}
          onPress={() => onPageChange(page + 1)}
          testID="pagination-next"
        />
      </View>
    </View>
  );
}
