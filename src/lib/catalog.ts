import "server-only";
import { cache } from "react";
import { createPublicClient } from "@/lib/supabase/public";
import type { Database } from "@/lib/database.types";
import { creditsPerCourse, DEFAULT_GIFT_CARD_PACKS, parseCreditPacks, type CreditPack } from "@/lib/pricing";

type TeacherRow = Database["public"]["Views"]["teacher_public"]["Row"];
type CourseRow = Database["public"]["Views"]["public_courses"]["Row"];

export type Community = "fr" | "nl";
export type Stage = "primaire" | "secondaire";

export type Subject = {
  id: string;
  slug: string;
  community: Community;
  stage: Stage;
  name: string;
  nameFr: string;
  family: string | null;
  isOpen: boolean;
};
export type Level = { id: string; slug: string; label: string; labelNl: string; stage: Stage; grade: number };
export type Region = { id: string; slug: string; name: string; nameNl: string };
export type Settings = {
  creditPriceCents: number;
  /** Packs proposés à l'achat, du plus petit au plus grand. */
  creditPacks: CreditPack[];
  courseMinutes: number;
  /** 1 crédit = 1 heure : un cours de 2 h utilise 2 crédits. */
  /** Cartes cadeaux à offrir (crédits, prix de l'heure). */
  giftCardPacks: CreditPack[];
  /** Parrainage : crédits offerts au parrain quand la famille parrainée achète au moins ce nombre de crédits. */
  referralMinCredits: number;
  referralRewardCredits: number;
  /** Crédits offerts le jour de l'anniversaire d'un élève. */
  birthdayGiftCredits: number;
  creditsPerCourse: number;
  groupSize: number;
  requestDeadlineHours: number;
  joinBeforeMinutes: number;
};
export type Reference = {
  subjects: Subject[];
  levels: Level[];
  regions: Region[];
  settings: Settings;
  subjectById: Map<string, Subject>;
  levelById: Map<string, Level>;
  regionById: Map<string, Region>;
};

export type MethodStep = { expr: string; note: string };

export type PublicTeacher = {
  id: string;
  slug: string;
  displayName: string;
  headline: string;
  bio: string;
  approach: string;
  methodExample: MethodStep[];
  subjectIds: string[];
  levelIds: string[];
  regionId: string | null;
  city: string | null;
  experienceYears: number | null;
  experience: string;
  certificationVerified: boolean;
  certificationTitle: string | null;
  certificationIssuer: string | null;
  certificationYear: number | null;
  portraitPath: string | null;
  portraitAlt: string | null;
  reviewCount: number;
  ratingAvg: number | null;
  coursesGiven: number;
};

export type Slot = {
  id: string;
  teacherId: string;
  startsAt: string;
  endsAt: string;
  deadlineAt: string;
  subjectId: string | null;
  levelId: string | null;
  status: "open" | "forming" | "confirmed";
  capacity: number;
  accepted: number;
  pending: number;
  requestable: boolean;
};

export type PublicReview = { id: string; rating: number; comment: string; authorLabel: string; createdAt: string };

export const getReference = cache(async (): Promise<Reference> => {
  const db = createPublicClient();
  const [subjects, levels, regions, settings] = await Promise.all([
    db.from("subjects").select("id, slug, community, stage, name, name_fr, family, is_open, sort").order("sort"),
    db.from("levels").select("id, slug, label, label_nl, stage, grade, sort").order("sort"),
    db.from("regions").select("id, slug, name, name_nl, sort").order("sort"),
    db
      .from("app_settings")
      .select("credit_price_cents, credit_packs, gift_card_packs, referral_min_credits, referral_reward_credits, birthday_gift_credits, course_minutes, group_size, request_deadline_hours, join_before_minutes")
      .maybeSingle(),
  ]);
  const s: Subject[] = (subjects.data ?? []).map((r) => ({
    id: r.id,
    slug: r.slug,
    community: r.community as Community,
    stage: r.stage as Stage,
    name: r.name,
    nameFr: r.name_fr,
    family: r.family,
    isOpen: r.is_open,
  }));
  const l: Level[] = (levels.data ?? []).map((r) => ({
    id: r.id,
    slug: r.slug,
    label: r.label,
    labelNl: r.label_nl,
    stage: r.stage as Stage,
    grade: r.grade,
  }));
  const g: Region[] = (regions.data ?? []).map((r) => ({ id: r.id, slug: r.slug, name: r.name, nameNl: r.name_nl }));
  const st = settings.data;
  return {
    subjects: s,
    levels: l,
    regions: g,
    settings: {
      creditPriceCents: st?.credit_price_cents ?? 1500,
      creditPacks: parseCreditPacks(st?.credit_packs),
      giftCardPacks: parseCreditPacks(st?.gift_card_packs, DEFAULT_GIFT_CARD_PACKS),
      referralMinCredits: st?.referral_min_credits ?? 10,
      referralRewardCredits: st?.referral_reward_credits ?? 1,
      birthdayGiftCredits: st?.birthday_gift_credits ?? 1,
      courseMinutes: st?.course_minutes ?? 120,
      creditsPerCourse: creditsPerCourse(st?.course_minutes ?? 120),
      groupSize: st?.group_size ?? 4,
      requestDeadlineHours: st?.request_deadline_hours ?? 24,
      joinBeforeMinutes: st?.join_before_minutes ?? 15,
    },
    subjectById: new Map(s.map((x) => [x.id, x])),
    levelById: new Map(l.map((x) => [x.id, x])),
    regionById: new Map(g.map((x) => [x.id, x])),
  };
});

function mapTeacher(r: TeacherRow): PublicTeacher {
  return {
    id: r.id!,
    slug: r.slug!,
    displayName: r.display_name ?? "",
    headline: r.headline ?? "",
    bio: r.bio ?? "",
    approach: r.approach ?? "",
    methodExample: Array.isArray(r.method_example) ? (r.method_example as MethodStep[]) : [],
    subjectIds: r.subject_ids ?? [],
    levelIds: r.level_ids ?? [],
    regionId: r.region_id,
    city: r.city,
    experienceYears: r.experience_years,
    experience: r.experience ?? "",
    certificationVerified: Boolean(r.certification_verified),
    certificationTitle: r.certification_title,
    certificationIssuer: r.certification_issuer,
    certificationYear: r.certification_year,
    portraitPath: r.portrait_path,
    portraitAlt: r.portrait_alt,
    reviewCount: r.review_count ?? 0,
    ratingAvg: r.rating_avg === null ? null : Number(r.rating_avg),
    coursesGiven: r.courses_given ?? 0,
  };
}

export function mapSlot(r: CourseRow): Slot {
  return {
    id: r.id!,
    teacherId: r.teacher_id!,
    startsAt: r.starts_at!,
    endsAt: r.ends_at!,
    deadlineAt: r.deadline_at!,
    subjectId: r.subject_id,
    levelId: r.level_id,
    status: r.status as Slot["status"],
    capacity: r.capacity ?? 4,
    accepted: r.accepted_count ?? 0,
    pending: r.pending_count ?? 0,
    requestable: Boolean(r.requestable),
  };
}

export const getTeachers = cache(async (): Promise<PublicTeacher[]> => {
  const { data } = await createPublicClient().from("teacher_public").select("*").order("approved_at");
  return (data ?? []).map(mapTeacher);
});

export const getTeacherBySlug = cache(async (slug: string): Promise<PublicTeacher | null> => {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const { data } = await createPublicClient().from("teacher_public").select("*").eq("slug", slug).maybeSingle();
  return data ? mapTeacher(data) : null;
});

export async function getTeacherSlots(teacherId: string): Promise<Slot[]> {
  const { data } = await createPublicClient()
    .from("public_courses")
    .select("*")
    .eq("teacher_id", teacherId)
    .order("starts_at")
    .limit(200);
  return (data ?? []).map(mapSlot);
}

export async function getSlot(id: string): Promise<Slot | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data } = await createPublicClient().from("public_courses").select("*").eq("id", id).maybeSingle();
  return data ? mapSlot(data) : null;
}

export async function getTeacherReviews(teacherId: string, limit = 12): Promise<PublicReview[]> {
  const { data } = await createPublicClient()
    .from("public_reviews")
    .select("id, rating, comment, author_label, created_at")
    .eq("teacher_id", teacherId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []).map((r) => ({
    id: r.id!,
    rating: r.rating!,
    comment: r.comment ?? "",
    authorLabel: r.author_label ?? "",
    createdAt: r.created_at!,
  }));
}

/** Un créneau convient-il à cette matière et cette année ? (créneau libre ou groupe en formation identique) */
export function slotFits(slot: Slot, subjectId?: string | null, levelId?: string | null) {
  if (!slot.requestable) return false;
  if (subjectId && slot.subjectId && slot.subjectId !== subjectId) return false;
  if (levelId && slot.levelId && slot.levelId !== levelId) return false;
  return true;
}

// ---------------------------------------------------------------------------
// Recherche de professeurs disponibles
// ---------------------------------------------------------------------------
export const searchKeys = ["cote", "niveau", "matiere", "region", "jour"] as const;
export type SearchFilters = Partial<Record<(typeof searchKeys)[number], string>>;

export function readSearchFilters(sp: Record<string, string | string[] | undefined>): SearchFilters {
  const out: SearchFilters = {};
  for (const k of searchKeys) {
    const v = sp[k];
    if (typeof v === "string" && /^[a-z0-9-]{1,40}$/.test(v)) out[k] = v;
  }
  return out;
}

export type TeacherResult = { teacher: PublicTeacher; slots: Slot[]; forming: number };

/** Weekday ISO (1 = lundi) d'un instant, heure de Bruxelles. */
function brusselsWeekday(isoTs: string) {
  const name = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Brussels", weekday: "short" }).format(new Date(isoTs));
  return ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(name) + 1;
}

export async function searchTeachers(filters: SearchFilters): Promise<{
  results: TeacherResult[];
  unavailable: PublicTeacher[];
  subject: Subject | null;
  level: Level | null;
  region: Region | null;
}> {
  const ref = await getReference();
  const subject = ref.subjects.find((s) => s.slug === filters.matiere && s.isOpen) ?? null;
  const level = ref.levels.find((l) => l.slug === filters.niveau) ?? null;
  const region = ref.regions.find((r) => r.slug === filters.region) ?? null;
  const community = filters.cote === "nl" ? "nl" : filters.cote === "fr" ? "fr" : null;
  const day = filters.jour && /^[1-7]$/.test(filters.jour) ? Number(filters.jour) : null;

  const teachers = (await getTeachers()).filter((t) => {
    if (subject && !t.subjectIds.includes(subject.id)) return false;
    if (level && !t.levelIds.includes(level.id)) return false;
    if (region && t.regionId !== region.id) return false;
    if (community && !t.subjectIds.some((id) => ref.subjectById.get(id)?.community === community)) return false;
    return true;
  });
  if (!teachers.length) return { results: [], unavailable: [], subject, level, region };

  const { data } = await createPublicClient()
    .from("public_courses")
    .select("*")
    .in("teacher_id", teachers.map((t) => t.id))
    .eq("requestable", true)
    .order("starts_at")
    .limit(1000);
  const slots = (data ?? []).map(mapSlot).filter((s) => {
    if (!slotFits(s, subject?.id, level?.id)) return false;
    if (day && brusselsWeekday(s.startsAt) !== day) return false;
    // Un groupe déjà lancé dans une autre matière ou une autre année ne convient pas.
    if (s.subjectId && !subject && community && ref.subjectById.get(s.subjectId)?.community !== community) return false;
    if (s.levelId && level && s.levelId !== level.id) return false;
    return true;
  });

  const byTeacher = new Map<string, Slot[]>();
  for (const s of slots) byTeacher.set(s.teacherId, [...(byTeacher.get(s.teacherId) ?? []), s]);

  const results: TeacherResult[] = [];
  const unavailable: PublicTeacher[] = [];
  for (const t of teachers) {
    const list = byTeacher.get(t.id) ?? [];
    if (list.length) {
      // Les groupes en formation d'abord : ils sont plus proches d'être validés.
      const forming = list.filter((s) => s.status === "forming");
      results.push({ teacher: t, slots: list, forming: forming.length });
    } else {
      unavailable.push(t);
    }
  }
  results.sort((a, b) => a.slots[0]!.startsAt.localeCompare(b.slots[0]!.startsAt));
  return { results, unavailable, subject, level, region };
}

/** Prochain créneau demandable par professeur (accueil, cartes). */
export async function nextSlotByTeacher(): Promise<Map<string, Slot>> {
  const { data } = await createPublicClient()
    .from("public_courses")
    .select("*")
    .eq("requestable", true)
    .order("starts_at")
    .limit(500);
  const map = new Map<string, Slot>();
  for (const s of (data ?? []).map(mapSlot)) if (!map.has(s.teacherId)) map.set(s.teacherId, s);
  return map;
}

/** Groupes en formation (au moins une demande), pour l'accueil. */
export async function formingGroups(limit = 5): Promise<Slot[]> {
  const { data } = await createPublicClient()
    .from("public_courses")
    .select("*")
    .eq("requestable", true)
    .eq("status", "forming")
    .order("starts_at")
    .limit(limit);
  return (data ?? []).map(mapSlot);
}
