'use client';

import { useState } from 'react';
import { ChevronDown, ChevronRight, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { getPostPath } from '@/lib/post-locale';
import { generateSlug } from '@/lib/slugify';
import { CharacterCounter } from '../_components/character-counter';
import { EditorButton } from '../_components/editor-button';
import { EditorInput } from '../_components/editor-input';
import { generateExcerpt } from '../_services/generate-excerpt';
import { selectLocale, useNewPostStore } from '../_store';

export function SeoSectionAction() {
  const [open, setOpen] = useState(false);
  const excerpt = useNewPostStore((s) => s.excerpt);
  const setExcerpt = useNewPostStore((s) => s.setExcerpt);
  const metaTitle = useNewPostStore((s) => s.metaTitle);
  const setMetaTitle = useNewPostStore((s) => s.setMetaTitle);
  const content = useNewPostStore((s) => s.content);
  const isGenerating = useNewPostStore((s) => s.isGeneratingExcerpt);
  const setIsGenerating = useNewPostStore((s) => s.setIsGeneratingExcerpt);
  const title = useNewPostStore((s) => s.title);
  const slug = useNewPostStore((s) => s.slug);
  const setSlug = useNewPostStore((s) => s.setSlug);
  const slugPattern = /^[a-z0-9가-힣-]*$/;
  const isSlugValid = slugPattern.test(slug);
  const locale = useNewPostStore(selectLocale);
  const isEnglish = locale === 'en';

  async function handleGenerate() {
    const { openCount } = useNewPostStore.getState();
    // 요약을 기다리는 사이 다른 글을 열었으면 그 글에 넣지 않는다
    const isCurrent = () => useNewPostStore.getState().openCount === openCount;
    setIsGenerating(true);
    try {
      const { excerpt: generated } = await generateExcerpt(content, locale);
      if (!isCurrent()) return;
      setExcerpt(generated);
      toast.success('AI 요약을 생성했습니다');
    } catch (error) {
      if (!isCurrent()) return;
      toast.error(
        error instanceof Error ? error.message : 'AI 요약 생성에 실패했습니다'
      );
    } finally {
      if (isCurrent()) setIsGenerating(false);
    }
  }

  return (
    <section className="mt-6 rounded-md border border-border">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 px-4 py-3 text-[15px] font-medium hover:bg-accent/50 cursor-pointer"
      >
        {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        SEO 설정
      </button>
      {open && (
        <div className="space-y-4 px-4 pb-4">
          {isEnglish ? (
            <div>
              <p className="mb-1 text-sm leading-none font-medium">URL</p>
              <p className="text-sm break-all">{getPostPath(slug, 'en')}</p>
              <p className="text-muted-foreground mt-1 text-xs">
                한국어판과 같은 주소 이름을 씁니다. 바꾸려면 한국어판에서
                바꾸세요.
              </p>
            </div>
          ) : (
            <div>
              <Label htmlFor="seo-slug" className="mb-1 block">
                URL slug
              </Label>
              <EditorInput
                id="seo-slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value.trim())}
                placeholder={title ? generateSlug(title) : 'my-post'}
                aria-invalid={!isSlugValid}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                /posts/{slug || (title ? generateSlug(title) : '…')} — 비우면
                제목으로 자동 생성됩니다.
              </p>
              {!isSlugValid && (
                <p className="mt-1 text-xs text-destructive">
                  영소문자, 숫자, 한글, 하이픈만 사용할 수 있습니다
                </p>
              )}
            </div>
          )}

          <div>
            <div className="mb-1 flex items-center justify-between">
              <Label htmlFor="seo-excerpt">요약 (excerpt)</Label>
              <CharacterCounter
                value={excerpt}
                recommendedMax={200}
                hardMax={500}
              />
            </div>
            <Textarea
              className="text-[15px] md:text-[15px]"
              id="seo-excerpt"
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              placeholder={`${isEnglish ? '검색' : '글 목록과 검색'} 결과 설명에 쓰입니다. AI 버튼으로 초안을 생성한 뒤 다듬으세요.`}
              rows={3}
            />
            <EditorButton
              type="button"
              variant="outline"
              className="mt-2"
              disabled={isGenerating || content.length === 0}
              onClick={handleGenerate}
            >
              <Sparkles />
              {isGenerating
                ? '생성 중…'
                : `AI로 ${isEnglish ? '영어 ' : ''}요약 생성`}
            </EditorButton>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <Label htmlFor="seo-meta-title">SEO 제목 (meta title)</Label>
              <CharacterCounter
                value={metaTitle}
                recommendedMax={60}
                hardMax={100}
              />
            </div>
            <EditorInput
              id="seo-meta-title"
              value={metaTitle}
              onChange={(e) => setMetaTitle(e.target.value)}
              placeholder={`비우면 ${isEnglish ? '영어' : '글'} 제목이 그대로 사용됩니다 (50–60자 권장)`}
            />
          </div>
        </div>
      )}
    </section>
  );
}
