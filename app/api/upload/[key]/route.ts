import { GET as getStoredUpload } from "../../uploads/[key]/route";

export async function GET(
  request: Request,
  context: { params: Promise<{ key: string }> },
) {
  return getStoredUpload(request, context);
}
