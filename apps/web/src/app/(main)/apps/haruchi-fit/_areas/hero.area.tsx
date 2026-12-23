import { cn } from '@/lib/utils';
import { AppDownloadButton } from '../../_components/app-download-button';
import { wrapClassName } from '../../_utils/landing-styles';
import { WorkoutGrid } from '../_components/workout-grid';
import { haruchiFitHero, haruchiFitMeta } from '../_utils/haruchi-fit-content';
import { downloadButtonClassName } from '../_utils/haruchi-fit-styles';

export function HeroArea() {
  const { eyebrow, heading, body, note, grid } = haruchiFitHero;

  return (
    <section
      className={cn(
        wrapClassName,
        'pt-9 pb-3 lg:grid lg:min-h-186 lg:grid-cols-[500fr_539fr] lg:items-center lg:gap-12 lg:py-10 xl:gap-20'
      )}
    >
      <div>
        <p className="text-sm font-semibold text-haruchi-orange lg:text-[15px]">
          {eyebrow}
        </p>
        <h1 className="mt-3 mb-4 text-[clamp(38px,11.5vw,45px)] leading-[1.02] font-bold tracking-[-0.035em] text-balance lg:mt-4.5 lg:mb-5.5 lg:text-[56px] xl:text-[70px]">
          {heading}
        </h1>
        <p className="text-[17px] text-pretty text-haruchi-muted lg:max-w-112.5 lg:text-xl lg:leading-normal">
          {body}
        </p>
        <AppDownloadButton
          appStoreUrl={haruchiFitMeta.appStoreUrl}
          note={note}
          className="mt-5.5 flex flex-col items-start gap-3 lg:mt-8 lg:flex-row lg:items-center lg:gap-4.5"
          buttonClassName={downloadButtonClassName}
          noteClassName="text-[12.5px] text-haruchi-muted lg:text-sm"
        />
      </div>
      <WorkoutGrid
        label={grid.label}
        levels={grid.levels}
        months={grid.months}
        className="mt-7.5 w-full max-w-[539px] lg:mt-0"
      />
    </section>
  );
}
