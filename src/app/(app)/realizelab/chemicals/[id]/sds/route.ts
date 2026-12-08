import { NextResponse, type NextRequest } from "next/server";
import { SDS_BUCKET } from "@/lib/media";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/utils";

/** Opens a chemical's uploaded safety data sheet through a short-lived link. */
export async function GET(_request: NextRequest, { params }: RouteContext<"/realizelab/chemicals/[id]/sds">) {
  const { id } = await params;
  if (!isUuid(id)) return new NextResponse("Not found", { status: 404 });

  const supabase = await createClient();
  // Row Level Security only returns the row to approved members.
  const { data } = await supabase.from("chemicals").select("sds_path").eq("id", id).maybeSingle();
  if (!data?.sds_path) return new NextResponse("Not found", { status: 404 });

  const { data: signed, error } = await supabase.storage.from(SDS_BUCKET).createSignedUrl(data.sds_path, 300);
  if (error || !signed) return new NextResponse("The file could not be opened.", { status: 404 });
  return NextResponse.redirect(signed.signedUrl);
}
