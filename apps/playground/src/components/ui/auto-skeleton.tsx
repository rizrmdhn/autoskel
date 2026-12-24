"use client"

import {
  AutoSkeleton as BaseAutoSkeleton,
  SHADCN_THEME,
  type AutoSkeletonProps,
} from "@rizrmdhn/autoskel-web"

import { Skeleton } from "@/components/ui/skeleton"

function AutoSkeleton(props: AutoSkeletonProps) {
  return (
    <BaseAutoSkeleton
      theme={SHADCN_THEME}
      boneComponent={Skeleton}
      {...props}
    />
  )
}

export { AutoSkeleton }
export { SkeletonPlaceholder, SkeletonRepeat } from "@rizrmdhn/autoskel-web"
