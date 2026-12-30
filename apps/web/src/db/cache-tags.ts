export const CACHE_TAGS = {
  posts: 'posts',
  categories: 'categories',
  // 늘 { expire: 0 }으로 무효화한다. 'max'가 뒤따르면 앞선 만료가 취소된다
  comments: 'comments',
  settings: 'settings',
  tags: 'tags',
  series: 'series',
} as const;
