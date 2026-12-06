import { afterEach, describe, expect, it } from "vitest";
import {
  ACADEMIA_MODULES,
  ACADEMIA_VIDEO_LESSON_IDS,
  formatVideoTime,
  getLessonPosterUrl,
  getLessonVideoUrl,
  hasLessonVideo,
} from "./academia";

describe("Academia LUFT media CDN mapping", () => {
  const originalEnv = process.env.NEXT_PUBLIC_MEDIA_CDN_URL;

  afterEach(() => {
    if (originalEnv === undefined) {
      delete process.env.NEXT_PUBLIC_MEDIA_CDN_URL;
    } else {
      process.env.NEXT_PUBLIC_MEDIA_CDN_URL = originalEnv;
    }
  });

  it("maps all 50 core lessons (Modules 1-10) to VPS CDN MP4 and WebP poster URLs", () => {
    delete process.env.NEXT_PUBLIC_MEDIA_CDN_URL;
    expect(ACADEMIA_VIDEO_LESSON_IDS.size).toBe(50);

    const coreModules = ACADEMIA_MODULES.filter((m) => m.number >= 1 && m.number <= 10);
    expect(coreModules).toHaveLength(10);

    for (const mod of coreModules) {
      expect(mod.lessons).toHaveLength(5);
      for (const lesson of mod.lessons) {
        expect(hasLessonVideo(lesson.id)).toBe(true);
        expect(getLessonVideoUrl(lesson.id)).toBe(`https://luft.com.co/cdn/academia/videos/${lesson.id}.mp4`);
        expect(getLessonPosterUrl(lesson.id)).toBe(`https://luft.com.co/cdn/academia/posters/${lesson.id}.webp`);
      }
    }
  });

  it("returns null for optional Module 11 mastery lessons without video assets", () => {
    for (const id of ["11.1", "11.2", "11.3", "11.4"]) {
      expect(hasLessonVideo(id)).toBe(false);
      expect(getLessonVideoUrl(id)).toBeNull();
      expect(getLessonPosterUrl(id)).toBeNull();
    }
  });

  it("respects custom NEXT_PUBLIC_MEDIA_CDN_URL and strips trailing slashes", () => {
    process.env.NEXT_PUBLIC_MEDIA_CDN_URL = "https://cdn.luft.com.co/media///";
    expect(getLessonVideoUrl("1.1")).toBe("https://cdn.luft.com.co/media/academia/videos/1.1.mp4");
    expect(getLessonPosterUrl("10.5")).toBe("https://cdn.luft.com.co/media/academia/posters/10.5.webp");
  });

  it("formats playback timestamps cleanly", () => {
    expect(formatVideoTime(0)).toBe("0:00");
    expect(formatVideoTime(9.8)).toBe("0:09");
    expect(formatVideoTime(120)).toBe("2:00");
    expect(formatVideoTime(-5)).toBe("0:00");
    expect(formatVideoTime(Number.NaN)).toBe("0:00");
  });
});
