import { DraftAction } from '../_actions/draft.action';
import { PreviewButtonAction } from '../_actions/preview-button.action';
import { PublishAction } from '../_actions/publish.action';
import { SaveErrorAction } from '../_actions/save-error.action';
import { SaveStatusAction } from '../_actions/save-status.action';

export function BottomBar() {
  return (
    <div className="sticky bottom-0 z-10 border-t bg-background px-4">
      <SaveErrorAction />
      <div className="flex items-center justify-between gap-2 py-3">
        <div className="flex items-center gap-3">
          <PreviewButtonAction />
          <SaveStatusAction />
        </div>

        <div className="flex items-center gap-2">
          <DraftAction />
          <PublishAction />
        </div>
      </div>
    </div>
  );
}
