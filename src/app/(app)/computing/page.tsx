import type { Metadata } from "next";
import Link from "next/link";
import { GuideHome } from "@/components/guide/views";
import { Card } from "@/components/ui";
import { VideoPlayer } from "@/components/video-player";
import { requireMember } from "@/lib/auth";
import { site } from "@/lib/config";
import { videoSource } from "@/lib/media";
import { mediaRef, sectionVideoPath } from "@/lib/media-ref";
import { createClient } from "@/lib/supabase/server";
import { loadMyTrainings } from "../training/data";
import { TrainingStatusCard } from "../training/training-status-card";
import { IntroVideoUpload } from "./intro-video-upload";

export const metadata: Metadata = { title: site.clusterName };

const introVideoPath = sectionVideoPath("computing");

/** Start page of the user guide: intro video, the "Introduction" page and the person's trainings. */
export default async function ComputingHome() {
  const profile = await requireMember();
  const isAdmin = profile.role === "admin";
  const supabase = await createClient();
  const [trainings, introVideo] = await Promise.all([
    loadMyTrainings(supabase, profile.id, { publishedOnly: true }),
    videoSource(supabase, mediaRef(introVideoPath)),
  ]);

  const videoCard = (introVideo || isAdmin) && (
    <div id="intro-video" className="scroll-mt-6">
      <Card title="Intro video: research data and computing">
        <div className="space-y-4">
          {introVideo ? (
            <VideoPlayer source={introVideo} title="Intro video: research data and computing" />
          ) : (
            <p className="text-sm text-slate-500">No intro video uploaded yet.</p>
          )}
          <p className="text-sm text-slate-600">
            New here? Watch this 3-minute introduction first, then take the{" "}
            <Link href="/training#computing" className="text-indigo-600 hover:underline">
              {site.clusterName} training
            </Link>
            .
          </p>
          {isAdmin && <IntroVideoUpload path={introVideoPath} hasVideo={introVideo !== null} />}
        </div>
      </Card>
    </div>
  );

  return (
    <GuideHome
      section="computing"
      title={site.clusterName}
      description={site.clusterDescription}
      top={videoCard}
      aside={<TrainingStatusCard section="computing" trainings={trainings} />}
    />
  );
}
