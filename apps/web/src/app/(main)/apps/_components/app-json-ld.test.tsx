import { render } from '@testing-library/react';
import { AppJsonLd } from './app-json-ld';

function renderJsonLd(description = 'A workout grid') {
  const { container } = render(
    <AppJsonLd
      slug="sample"
      name="Sample"
      description={description}
      category="HealthApplication"
      operatingSystem="iOS 17.0 or later"
      downloadUrl="https://apps.apple.com/app/id1"
      iconSrc="/sample/icon.png"
    />
  );
  return container.querySelector('script')?.innerHTML ?? '';
}

describe('AppJsonLd', () => {
  it('소개페이지 주소와 스토어 주소를 나눠 넣는다', () => {
    const data = JSON.parse(renderJsonLd());
    expect(data.url).toMatch(/^https?:\/\/.+\/apps\/sample$/);
    expect(data.downloadUrl).toBe('https://apps.apple.com/app/id1');
    expect(data.image).toMatch(/^https?:\/\/.+\/sample\/icon\.png$/);
  });

  it('무료로 표시하고 평점은 넣지 않는다', () => {
    const data = JSON.parse(renderJsonLd());
    expect(data.offers.price).toBe('0');
    expect(data).not.toHaveProperty('aggregateRating');
  });

  it('script 태그를 닫는 문자열을 그대로 내보내지 않는다', () => {
    const html = renderJsonLd('</script><b>');
    expect(html).not.toContain('</script>');
    expect(JSON.parse(html).description).toBe('</script><b>');
  });
});
