import { toast } from 'sonner';
import { useNewPostStore } from '../_store';

/** 직접 누른 저장이 실패했을 때 알린다. 다른 곳에서 바뀐 영어판이면 어느 글을 남길지 바로 묻는다 */
export function reportSaveFailure(result: {
  error: string;
  isConflict?: true;
}) {
  if (result.isConflict) useNewPostStore.getState().openConflict();
  else toast.error(result.error);
}
