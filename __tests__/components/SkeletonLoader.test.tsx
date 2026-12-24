import React from 'react';
import { render } from '@testing-library/react-native';
import { cancelAnimation } from 'react-native-reanimated';
import {
  MapHeaderSkeleton,
  ReportCardSkeleton,
  SkeletonBox,
} from '@/components/SkeletonLoader';

describe('SkeletonLoader', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders SkeletonBox and cancels Reanimated animation cleanly on unmount', async () => {
    const { toJSON, unmount } = await render(
      <SkeletonBox width={120} height={24} borderRadius={12} />
    );

    expect(toJSON()).not.toBeNull();

    await unmount();

    expect(cancelAnimation).toHaveBeenCalledTimes(1);
  });

  it('renders MapHeaderSkeleton and cancels all child skeleton animations on unmount', async () => {
    const { toJSON, unmount } = await render(<MapHeaderSkeleton />);

    expect(toJSON()).not.toBeNull();

    await unmount();

    expect(cancelAnimation).toHaveBeenCalledTimes(7);
  });

  it('renders ReportCardSkeleton and cancels all child skeleton animations on unmount', async () => {
    const { toJSON, unmount } = await render(<ReportCardSkeleton />);

    expect(toJSON()).not.toBeNull();

    await unmount();

    expect(cancelAnimation).toHaveBeenCalledTimes(3);
  });
});
