import { selectBotCategories } from '@/db/queries/bot-posts';
import { handleBotRequest } from '../_utils/handle-bot-request';

export async function GET(request: Request) {
  return handleBotRequest(request, async () => ({
    categories: await selectBotCategories(),
  }));
}
